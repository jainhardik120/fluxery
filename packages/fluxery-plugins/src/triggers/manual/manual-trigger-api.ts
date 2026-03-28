import {
  defineHttpPlugin,
  defineTrpcPlugin,
  type ApiHooks,
  type SerializableObjectRecord,
} from '@fluxery/core';
import { z } from 'zod';

const manualTriggerPayloadSchema = z.object({
  context: z.record(z.string(), z.unknown()),
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  nodeId: z.string().optional(),
});

type ManualTriggerContext<TContext extends SerializableObjectRecord> = TContext & {
  trigger: { type: string; id: string; data?: SerializableObjectRecord | null };
};

type ManualTriggerDefinition = {
  nodeId: string;
  payloadSchema: z.core.JSONSchema._JSONSchema | null;
};

type PluginCallbacks<
  Context extends SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord,
> = {
  contextSchema: z.ZodType<Context>;
  listTriggers: (input: { context: Context }) => Promise<ManualTriggerDefinition[]>;
  saveTrigger: (input: {
    extras: Context;
    nodeId: string;
    payloadSchema: z.core.JSONSchema._JSONSchema | null;
  }) => Promise<void>;
  deleteTrigger: (input: { extras: Context; nodeId: string }) => Promise<void>;
  triggerCallback: (
    workflowContext: ManualTriggerContext<Context> & TriggerExtraContext,
  ) => Promise<string>;
  preCheck: (input: {
    context: Context;
    data?: SerializableObjectRecord | null;
    nodeId?: string;
  }) => Promise<TriggerExtraContext> | TriggerExtraContext;
};

const manualTriggerTRPCPlugin = <
  Context extends SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord,
>(
  callbacks: PluginCallbacks<Context, TriggerExtraContext>,
  hooks?: ApiHooks,
) =>
  defineTrpcPlugin({
    name: 'manual-trigger',
    hooks,
    createRouter: ({ router, procedure }) => {
      return router({
        listTriggers: procedure
          .input(
            z.object({
              context: callbacks.contextSchema,
            }),
          )
          .query(({ input }) => {
            return callbacks.listTriggers(input);
          }),
        saveTrigger: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              payloadSchema: z.unknown().nullable(),
              extras: callbacks.contextSchema,
            }),
          )
          .mutation(({ input }) => {
            return callbacks.saveTrigger({
              ...input,
              payloadSchema: input.payloadSchema as z.core.JSONSchema._JSONSchema | null,
            });
          }),
        deleteTrigger: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              extras: callbacks.contextSchema,
            }),
          )
          .mutation(({ input }) => {
            return callbacks.deleteTrigger(input);
          }),
      });
    },
  });

const manualTriggerHTTPPlugin = <
  Context extends SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord,
>(
  callbacks: PluginCallbacks<Context, TriggerExtraContext>,
) =>
  defineHttpPlugin({
    path: '/trigger/manual',
    handler: async (req) => {
      if (req.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405 });
      }
      const payload = manualTriggerPayloadSchema.safeParse(await req.json());
      if (!payload.success) {
        return new Response(`Invalid input: ${payload.error.message}`, { status: 400 });
      }
      const parsedContext = callbacks.contextSchema.safeParse(payload.data.context);
      if (!parsedContext.success) {
        return new Response(`Invalid input: ${parsedContext.error.message}`, { status: 400 });
      }
      const input = {
        context: parsedContext.data,
        data: (payload.data.data as SerializableObjectRecord | null) ?? null,
        nodeId: payload.data.nodeId,
      };
      const extraContext = await callbacks.preCheck(input);
      const workflowContext: ManualTriggerContext<Context> = {
        ...parsedContext.data,
        trigger: {
          type: 'manual',
          id: `manual:${input.nodeId ?? 'default'}`,
          data: input.data,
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

export const manualTriggerPlugin = <
  Context extends SerializableObjectRecord = SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
>(
  callbacks: PluginCallbacks<Context, TriggerExtraContext>,
  hooks?: ApiHooks,
) => [manualTriggerTRPCPlugin(callbacks, hooks), manualTriggerHTTPPlugin(callbacks)];

export type ManualTriggerPlugin = ReturnType<typeof manualTriggerTRPCPlugin>;
