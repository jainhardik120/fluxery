import { and, eq, notInArray } from 'drizzle-orm';

import type { Database } from '@/db';
import { flowTriggers } from '@/db/schema';

type FlowTriggerInsert = typeof flowTriggers.$inferInsert;

export const syncFlowTriggersForWorkflow = async (
  db: Database,
  flowId: string,
  triggers: FlowTriggerInsert[],
): Promise<void> => {
  await db.transaction(async (tx) => {
    const triggerIds = triggers.map((trigger) => trigger.id);

    if (triggerIds.length === 0) {
      await tx.delete(flowTriggers).where(eq(flowTriggers.flowId, flowId));
    } else {
      await tx
        .delete(flowTriggers)
        .where(and(eq(flowTriggers.flowId, flowId), notInArray(flowTriggers.id, triggerIds)));
    }

    for (const trigger of triggers) {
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
    }
  });
};
