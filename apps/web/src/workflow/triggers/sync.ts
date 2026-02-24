import {
  syncWorkflowTriggersWithCallbacks,
  type WorkflowTriggerRecord,
} from '@hardik-jain/workflow-editor-inngest-backend/triggers';
import { and, eq, notInArray } from 'drizzle-orm';

import type { Database } from '@/db';
import { flowTriggers } from '@/db/schema';

import type { WorkflowId } from '@hardik-jain/workflow-editor-core';

export const syncFlowTriggersForWorkflow = async (
  db: Database,
  flowId: WorkflowId,
  triggers: WorkflowTriggerRecord[],
): Promise<void> => {
  await db.transaction(async (tx) => {
    await syncWorkflowTriggersWithCallbacks(flowId, triggers, {
      clearWorkflowTriggers: async (workflowId) => {
        await tx.delete(flowTriggers).where(eq(flowTriggers.flowId, workflowId));
      },
      deleteWorkflowTriggersNotIn: async (workflowId, triggerIds) => {
        await tx
          .delete(flowTriggers)
          .where(and(eq(flowTriggers.flowId, workflowId), notInArray(flowTriggers.id, triggerIds)));
      },
      upsertWorkflowTrigger: async (trigger) => {
        await tx
          .insert(flowTriggers)
          .values(trigger)
          .onConflictDoUpdate({
            set: {
              cronExpression: trigger.cronExpression,
              enabled: trigger.enabled,
              eventFilter: trigger.eventFilter,
              eventName: trigger.eventName,
              httpKeyHash: trigger.httpKeyHash,
              name: trigger.name,
              payload: trigger.payload,
              payloadSchema: trigger.payloadSchema,
              type: trigger.type,
              updatedAt: new Date(),
            },
            target: flowTriggers.id,
          });
      },
    });
  });
};
