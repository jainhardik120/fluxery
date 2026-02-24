import {
  emitWorkflowEventWithCallbacks,
  type EmitWorkflowEventInput,
} from '@hardik-jain/workflow-editor-inngest-backend/triggers';
import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { flowTriggers } from '@/db/schema';

import { runWorkflowFromTrigger } from './run-workflow';

export const emitWorkflowEvent = async (input: EmitWorkflowEventInput) => {
  return emitWorkflowEventWithCallbacks(input, {
    listEnabledEventTriggersByEventName: async (eventName) => {
      return db
        .select({
          eventFilter: flowTriggers.eventFilter,
          flowId: flowTriggers.flowId,
          id: flowTriggers.id,
          name: flowTriggers.name,
          payload: flowTriggers.payload,
          payloadSchema: flowTriggers.payloadSchema,
        })
        .from(flowTriggers)
        .where(
          and(
            eq(flowTriggers.type, 'event'),
            eq(flowTriggers.enabled, true),
            eq(flowTriggers.eventName, eventName),
          ),
        );
    },
    runWorkflow: runWorkflowFromTrigger,
  });
};
