import { defineHTTPPlugin, type JsonSerializable, type WorkflowId } from '@fluxery/core';
import { z } from 'zod';

import type { WorkflowTriggerNodeContext } from '../types';

const cronTriggerInputSchema = z.object({
  cronTriggerId: z.string().min(1),
});

type WorkflowContext = WorkflowTriggerNodeContext & { workflowId: string };

export const cronTriggerPlugin = <ExtraContext extends JsonSerializable = JsonSerializable>({
  triggerCallback,
  preCheck,
}: {
  triggerCallback: (workflowContext: WorkflowContext & ExtraContext) => Promise<string>;
  preCheck: (
    input: z.infer<typeof cronTriggerInputSchema>,
  ) =>
    | Promise<ExtraContext & { workflowId: WorkflowId; nodeId: string }>
    | (ExtraContext & { workflowId: WorkflowId; nodeId: string });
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
        workflowId: extraContext.workflowId,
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
