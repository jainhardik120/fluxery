import { defineHTTPPlugin, type JsonSerializable } from '@fluxery/core';
import { z } from 'zod';

import type { SerializableObjectRecord, WorkflowTriggerNodeContext } from '../types';

const manualTriggerInputSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  nodeId: z.string(),
  workflowId: z.string().brand('workflowId'),
});

type WorkflowContext = WorkflowTriggerNodeContext & { workflowId: string };

export const manualTriggerPlugin = <ExtraContext extends JsonSerializable = JsonSerializable>({
  triggerCallback,
  preCheck,
}: {
  triggerCallback: (workflowContext: WorkflowContext & ExtraContext) => Promise<string>;
  preCheck: (
    input: z.infer<typeof manualTriggerInputSchema>,
  ) => Promise<ExtraContext> | ExtraContext;
}) =>
  defineHTTPPlugin({
    endpoint: '/trigger/manual',
    handler: async (req) => {
      if (req.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405 });
      }
      const input = manualTriggerInputSchema.safeParse(await req.json());
      if (!input.success) {
        return new Response(`Invalid input: ${input.error.message}`, { status: 400 });
      }
      const extraContext = await preCheck(input.data);
      const workflowContext: WorkflowContext = {
        workflowId: input.data.workflowId,
        trigger: {
          type: 'manual',
          id: `manual:${input.data.nodeId}`,
          data: (input.data.data as SerializableObjectRecord | null) ?? null,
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
