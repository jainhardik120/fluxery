import { defineEventTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { flowTriggers } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';

import { workflowEventDefinitions } from './event-definitions';

const getNodeIdFromTriggerId = (workflowId: string, triggerId: string): string | null => {
  const prefix = `${workflowId}:`;
  if (!triggerId.startsWith(prefix)) {
    return null;
  }

  return triggerId.slice(prefix.length);
};

export const { sendEvent } = defineEventTriggerPlugin({
  events: workflowEventDefinitions,
  getWorkflowsFromEventName: async (eventName) => {
    const triggerRows = await db
      .select({
        flowId: flowTriggers.flowId,
        triggerId: flowTriggers.id,
      })
      .from(flowTriggers)
      .where(
        and(
          eq(flowTriggers.type, 'event'),
          eq(flowTriggers.enabled, true),
          eq(flowTriggers.eventName, eventName),
        ),
      );

    return triggerRows.flatMap((trigger) => {
      const nodeId = getNodeIdFromTriggerId(trigger.flowId, trigger.triggerId);
      if (nodeId === null) {
        return [];
      }

      return [
        {
          nodeId,
          workflowId: trigger.flowId,
        },
      ];
    });
  },
  triggerWorkflow,
});
