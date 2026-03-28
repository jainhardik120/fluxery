import { randomUUID } from 'node:crypto';

import { cronTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq, inArray, sql } from 'drizzle-orm';

import { db } from '@/db';
import { flowExtraData, type WorkflowId } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';
import {
  notifySchedulerDeleteCronTrigger,
  notifySchedulerUpsertCronTrigger,
} from '@/workflow/triggers/scheduler-client';

const TRIGGER_CRON = 'trigger-cron';
const CRON_TRIGGER_ID_FIELD = 'cron-trigger-id';

type FlowExtraDataRow = {
  data: Record<string, unknown> | null;
  id: string;
};

type FlowExtraDataRowWithNodeId = FlowExtraDataRow & {
  nodeId: string;
};

type FlowExtraDataRowWithNodeAndFlowId = FlowExtraDataRowWithNodeId & {
  flowId: WorkflowId;
};

const getFlowExtraDataRows = async ({
  workflowId,
  nodeId,
  type,
}: {
  workflowId: WorkflowId;
  nodeId: string;
  type: string;
}): Promise<FlowExtraDataRow[]> => {
  return db
    .select({ data: flowExtraData.data, id: flowExtraData.id })
    .from(flowExtraData)
    .where(
      and(
        eq(flowExtraData.flowId, workflowId),
        eq(flowExtraData.nodeId, nodeId),
        eq(sql`${flowExtraData.data}->>'type'`, type),
      ),
    );
};

const getAllFlowExtraDataRowsByType = async (
  type: string,
): Promise<FlowExtraDataRowWithNodeAndFlowId[]> => {
  return db
    .select({
      data: flowExtraData.data,
      flowId: flowExtraData.flowId,
      id: flowExtraData.id,
      nodeId: flowExtraData.nodeId,
    })
    .from(flowExtraData)
    .where(eq(sql`${flowExtraData.data}->>'type'`, type));
};

const deleteFlowExtraDataRows = async (ids: string[]): Promise<number> => {
  if (ids.length === 0) {
    return 0;
  }

  const rows = await db
    .delete(flowExtraData)
    .where(inArray(flowExtraData.id, ids))
    .returning({ id: flowExtraData.id });

  return rows.length;
};

const getStringDataValue = (
  data: Record<string, unknown> | null,
  key: string,
): string | undefined => {
  const value = data?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

const getCronTriggerId = (data: Record<string, unknown> | null): string | undefined => {
  return getStringDataValue(data, CRON_TRIGGER_ID_FIELD);
};

const getCronExpression = (data: Record<string, unknown> | null): string | undefined => {
  return getStringDataValue(data, 'cronExpression');
};

const listActiveCronTriggers = async () => {
  const rows = await getAllFlowExtraDataRowsByType(TRIGGER_CRON);

  return rows.flatMap((row) => {
    const cronTriggerId = getCronTriggerId(row.data);
    const cronExpression = getCronExpression(row.data);

    if (cronTriggerId === undefined || cronExpression === undefined) {
      return [];
    }

    return [
      {
        cronExpression,
        cronTriggerId,
        flowId: row.flowId,
        nodeId: row.nodeId,
      },
    ];
  });
};

export const createCronTriggerApiPlugin = () =>
  cronTriggerPlugin<{ workflowId: WorkflowId }>({
    listActiveTriggers: listActiveCronTriggers,
    saveTrigger: async ({ nodeId, extras, cronExpression }) => {
      const normalizedCronExpression = cronExpression.trim();
      const existingRows = await getFlowExtraDataRows({
        workflowId: extras.workflowId,
        nodeId,
        type: TRIGGER_CRON,
      });

      if (normalizedCronExpression.length === 0) {
        await deleteFlowExtraDataRows(existingRows.map((row) => row.id));
        await Promise.all(
          existingRows.flatMap((row) => {
            const cronTriggerId = getCronTriggerId(row.data);
            return cronTriggerId === undefined
              ? []
              : [notifySchedulerDeleteCronTrigger(cronTriggerId)];
          }),
        );
        return;
      }

      const existingRow = existingRows[0];
      const cronTriggerId = getCronTriggerId(existingRow?.data ?? null) ?? randomUUID();
      const data = {
        type: TRIGGER_CRON,
        [CRON_TRIGGER_ID_FIELD]: cronTriggerId,
        cronExpression: normalizedCronExpression,
      };

      if (existingRow === undefined) {
        await db.insert(flowExtraData).values({
          flowId: extras.workflowId,
          nodeId,
          data,
        });
      } else {
        await db.update(flowExtraData).set({ data }).where(eq(flowExtraData.id, existingRow.id));
      }

      const staleRows = existingRows.slice(1);
      await deleteFlowExtraDataRows(staleRows.map((row) => row.id));
      await Promise.all(
        staleRows.flatMap((row) => {
          const staleCronTriggerId = getCronTriggerId(row.data);
          return staleCronTriggerId === undefined || staleCronTriggerId === cronTriggerId
            ? []
            : [notifySchedulerDeleteCronTrigger(staleCronTriggerId)];
        }),
      );
      await notifySchedulerUpsertCronTrigger({
        cronExpression: normalizedCronExpression,
        cronTriggerId,
        flowId: extras.workflowId,
        nodeId,
      });
    },
    deleteTrigger: async ({ nodeId, extras }) => {
      const existingRows = await getFlowExtraDataRows({
        workflowId: extras.workflowId,
        nodeId,
        type: TRIGGER_CRON,
      });

      await deleteFlowExtraDataRows(existingRows.map((row) => row.id));
      await Promise.all(
        existingRows.flatMap((row) => {
          const cronTriggerId = getCronTriggerId(row.data);
          return cronTriggerId === undefined
            ? []
            : [notifySchedulerDeleteCronTrigger(cronTriggerId)];
        }),
      );
    },
    triggerCallback: triggerWorkflow,
    preCheck: async ({ cronTriggerId }) => {
      const triggerRows = await db
        .select({
          flowId: flowExtraData.flowId,
          nodeId: flowExtraData.nodeId,
        })
        .from(flowExtraData)
        .where(
          and(
            eq(sql`${flowExtraData.data}->>'type'`, TRIGGER_CRON),
            eq(sql`${flowExtraData.data}->>'cron-trigger-id'`, cronTriggerId),
          ),
        );
      const trigger = triggerRows[0];

      if (triggerRows.length === 0 || trigger === undefined) {
        throw new Error('Cron trigger not found');
      }

      return {
        nodeId: trigger.nodeId,
        workflowId: trigger.flowId,
      };
    },
  });
