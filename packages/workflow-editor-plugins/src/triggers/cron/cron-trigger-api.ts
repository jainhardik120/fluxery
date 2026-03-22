import { defineHTTPPlugin, defineTRPCPlugin, type Hooks } from '@fluxery/core';
import { z } from 'zod';

import type { SerializableObjectRecord, WorkflowTriggerNodeContext } from '../types';

const cronTriggerInputSchema = z.object({
  cronTriggerId: z.string().min(1),
});

type WorkflowContext = WorkflowTriggerNodeContext;

type PluginCallbacks<ExtraContext extends SerializableObjectRecord> = {
  saveTrigger: (input: {
    cronExpression: string;
    extras: ExtraContext;
    nodeId: string;
  }) => Promise<void>;
  deleteTrigger: (input: { extras: ExtraContext; nodeId: string }) => Promise<void>;
  triggerCallback: (workflowContext: WorkflowContext & ExtraContext) => Promise<string>;
  preCheck: (
    input: z.infer<typeof cronTriggerInputSchema>,
  ) => Promise<ExtraContext & { nodeId: string }> | (ExtraContext & { nodeId: string });
};

const cronTriggerTRPCPlugin = <ExtraContext extends SerializableObjectRecord>(
  callbacks: PluginCallbacks<ExtraContext>,
  hooks?: Hooks,
) =>
  defineTRPCPlugin({
    name: 'cron-trigger',
    hooks,
    handlers: ({ router, procedure }) => {
      return router({
        saveTrigger: procedure
          .input(
            z.object({
              cronExpression: z.string(),
              nodeId: z.string().brand('nodeId'),
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .mutation(({ input }) => {
            const extras = input.extras as ExtraContext;
            return callbacks.saveTrigger({ ...input, extras });
          }),
        deleteTrigger: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .mutation(({ input }) => {
            const extras = input.extras as ExtraContext;
            return callbacks.deleteTrigger({ ...input, extras });
          }),
      });
    },
  });

const cronTriggerHTTPPlugin = <ExtraContext extends SerializableObjectRecord>(
  callbacks: PluginCallbacks<ExtraContext>,
) =>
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
      const extraContext = await callbacks.preCheck(input.data);
      const workflowContext: WorkflowContext = {
        trigger: {
          type: 'cron',
          id: `cron:${extraContext.nodeId}`,
          data: null,
        },
      };
      const eventId = await callbacks.triggerCallback({
        ...extraContext,
        ...workflowContext,
      });
      return Response.json({
        eventId,
      });
    },
  });

export const cronTriggerPlugin = <
  ExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
>(
  callbacks: PluginCallbacks<ExtraContext>,
  hooks?: Hooks,
) => [cronTriggerTRPCPlugin(callbacks, hooks), cronTriggerHTTPPlugin(callbacks)];

export type CronTriggerPlugin = ReturnType<typeof cronTriggerTRPCPlugin>;
