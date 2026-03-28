import { manualTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flowExtraData, flows, type WorkflowId } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';

const TRIGGER_MANUAL = 'trigger-manual';
const WORKFLOW_NOT_FOUND = 'Workflow not found';

type FlowExtraDataRow = {
  data: Record<string, unknown> | null;
  id: string;
};

type FlowExtraDataRowWithNodeId = FlowExtraDataRow & {
  nodeId: string;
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

const getWorkflowExtraDataRowsByType = async ({
  workflowId,
  type,
}: {
  workflowId: WorkflowId;
  type: string;
}): Promise<FlowExtraDataRowWithNodeId[]> => {
  return db
    .select({
      data: flowExtraData.data,
      id: flowExtraData.id,
      nodeId: flowExtraData.nodeId,
    })
    .from(flowExtraData)
    .where(
      and(eq(flowExtraData.flowId, workflowId), eq(sql`${flowExtraData.data}->>'type'`, type)),
    );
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

const deleteNodeExtraData = async ({
  workflowId,
  nodeId,
  type,
}: {
  workflowId: WorkflowId;
  nodeId: string;
  type: string;
}): Promise<number> => {
  const rows = await getFlowExtraDataRows({ workflowId, nodeId, type });
  return deleteFlowExtraDataRows(rows.map((row) => row.id));
};

export const createManualTriggerApiPlugin = () =>
  manualTriggerPlugin<{ workflowId: WorkflowId }>({
    contextSchema: z.object({
      workflowId: z.string().brand('workflowId'),
    }),
    listTriggers: async ({ context }) => {
      const triggerRows = await getWorkflowExtraDataRowsByType({
        workflowId: context.workflowId,
        type: TRIGGER_MANUAL,
      });

      return triggerRows.map((row) => {
        const data = row.data as {
          payloadSchema?: Record<string, unknown> | boolean | null;
        } | null;

        return {
          nodeId: row.nodeId,
          payloadSchema: (data?.payloadSchema as Record<string, unknown> | boolean | null) ?? null,
        };
      });
    },
    saveTrigger: async ({ nodeId, extras, payloadSchema }) => {
      const existingRows = await getFlowExtraDataRows({
        workflowId: extras.workflowId,
        nodeId,
        type: TRIGGER_MANUAL,
      });
      const existingRow = existingRows[0];
      const data = {
        type: TRIGGER_MANUAL,
        payloadSchema,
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

      await deleteFlowExtraDataRows(existingRows.slice(1).map((row) => row.id));
    },
    deleteTrigger: async ({ nodeId, extras }) => {
      await deleteNodeExtraData({
        workflowId: extras.workflowId,
        nodeId,
        type: TRIGGER_MANUAL,
      });
    },
    triggerCallback: triggerWorkflow,
    preCheck: async ({ context, nodeId }) => {
      const foundWorkflow = await db
        .select()
        .from(flows)
        .where(eq(flows.id, context.workflowId))
        .limit(1);
      const workflow = foundWorkflow[0];

      if (workflow === undefined) {
        throw new Error(WORKFLOW_NOT_FOUND);
      }

      if (nodeId !== undefined) {
        const foundTriggerRows = await getFlowExtraDataRows({
          workflowId: context.workflowId,
          nodeId,
          type: TRIGGER_MANUAL,
        });

        if (foundTriggerRows.length === 0) {
          throw new Error('Manual trigger not found');
        }
      }

      return {};
    },
  });
