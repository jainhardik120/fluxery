import { createHttpWorkflowTriggerRouteHandler } from '@hardik-jain/workflow-editor-inngest-backend/triggers';
import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { flowTriggers } from '@/db/schema';
import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';

export const POST = createHttpWorkflowTriggerRouteHandler({
  findHttpTriggerByHashedKey: async (triggerKeyHash) => {
    const triggerRows = await db
      .select({
        flowId: flowTriggers.flowId,
        id: flowTriggers.id,
        name: flowTriggers.name,
        payload: flowTriggers.payload,
        payloadSchema: flowTriggers.payloadSchema,
      })
      .from(flowTriggers)
      .where(
        and(
          eq(flowTriggers.httpKeyHash, triggerKeyHash),
          eq(flowTriggers.type, 'http'),
          eq(flowTriggers.enabled, true),
        ),
      )
      .limit(1);

    return triggerRows[0] ?? null;
  },
  runWorkflow: runWorkflowFromTrigger,
});
