import { defineEventTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { flowExtraData } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';

import { workflowEventDefinitions } from './event-definitions';

export const { sendEvent } = defineEventTriggerPlugin({
  events: workflowEventDefinitions,
  getWorkflowsFromEventName: async (eventName) => {
    const triggerRows = await db
      .select({
        flowId: flowExtraData.flowId,
        nodeId: flowExtraData.nodeId,
      })
      .from(flowExtraData)
      .where(
        and(
          eq(sql`${flowExtraData.data}->>'type'`, 'trigger-event'),
          eq(sql`${flowExtraData.data}->>'eventName'`, eventName),
        ),
      );
    return triggerRows.flatMap((trigger) => {
      return [
        {
          nodeId: trigger.nodeId,
          workflowId: trigger.flowId,
        },
      ];
    });
  },
  triggerWorkflow,
});
