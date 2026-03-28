import { eventTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq, inArray, sql } from 'drizzle-orm';

import { db } from '@/db';
import { flowExtraData, type WorkflowId } from '@/db/schema';

const TRIGGER_EVENT = 'trigger-event';

type FlowExtraDataRow = {
  data: Record<string, unknown> | null;
  id: string;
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

export const createEventTriggerApiPlugin = () =>
  eventTriggerPlugin<{ workflowId: WorkflowId }>({
    saveTrigger: async ({ nodeId, extras, eventName }) => {
      const normalizedEventName = eventName.trim();

      if (normalizedEventName.length === 0) {
        await deleteNodeExtraData({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_EVENT,
        });
        return;
      }

      const existingRows = await getFlowExtraDataRows({
        workflowId: extras.workflowId,
        nodeId,
        type: TRIGGER_EVENT,
      });
      const existingRow = existingRows[0];
      const data = {
        type: TRIGGER_EVENT,
        eventName: normalizedEventName,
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
        type: TRIGGER_EVENT,
      });
    },
  });
