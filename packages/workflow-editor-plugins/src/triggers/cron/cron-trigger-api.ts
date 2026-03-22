import { defineHTTPPlugin } from '@fluxery/core';
import { z } from 'zod';

import type { SerializableObjectRecord, WorkflowTriggerNodeContext } from '../types';

const cronTriggerInputSchema = z.object({
  cronTriggerId: z.string().min(1),
});

type WorkflowContext = WorkflowTriggerNodeContext;

export const cronTriggerPlugin = <
  ExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
>({
  triggerCallback,
  preCheck,
}: {
  triggerCallback: (workflowContext: WorkflowContext & ExtraContext) => Promise<string>;
  preCheck: (
    input: z.infer<typeof cronTriggerInputSchema>,
  ) => Promise<ExtraContext & { nodeId: string }> | (ExtraContext & { nodeId: string });
}) =>
  defineHTTPPlugin({
    endpoint: '/trigger/cron',
    handler: async (req) => {
      if (req.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405 });
      }
      const input = cronTriggerInputSchema.safeParse(await req.json());
      if (!input.success) {
        return new Response(`Invalid input: ${input.error.message}`, { status: 400 });
      }
      const extraContext = await preCheck(input.data);
      const workflowContext: WorkflowContext = {
        trigger: {
          type: 'cron',
          id: `cron:${extraContext.nodeId}`,
          data: null,
        },
      };
      const eventId = await triggerCallback({
        ...extraContext,
        ...workflowContext,
      });
      return Response.json({
        eventId,
      });
    },
  });
