import { defineHTTPPlugin, defineTRPCPlugin, type Hooks, type WorkflowId } from '@fluxery/core';
import { z } from 'zod';

import type { SerializableObjectRecord, WorkflowTriggerNodeContext } from '../types';

const manualTriggerInputSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  nodeId: z.string().optional(),
  workflowId: z.string().brand('workflowId'),
});

type WorkflowContext = WorkflowTriggerNodeContext & { workflowId: string };

type ManualTriggerDefinition = {
  nodeId: string;
  payloadSchema: z.core.JSONSchema._JSONSchema | null;
};

type PluginCallbacks<
  MutationExtraContext extends SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord,
> = {
  listTriggers: (input: { workflowId: WorkflowId }) => Promise<ManualTriggerDefinition[]>;
  saveTrigger: (input: {
    extras: MutationExtraContext;
    nodeId: string;
    payloadSchema: z.core.JSONSchema._JSONSchema | null;
  }) => Promise<void>;
  deleteTrigger: (input: { extras: MutationExtraContext; nodeId: string }) => Promise<void>;
  triggerCallback: (workflowContext: WorkflowContext & TriggerExtraContext) => Promise<string>;
  preCheck: (
    input: z.infer<typeof manualTriggerInputSchema>,
  ) => Promise<TriggerExtraContext> | TriggerExtraContext;
};

const manualTriggerTRPCPlugin = <MutationExtraContext extends SerializableObjectRecord>(
  callbacks: PluginCallbacks<MutationExtraContext, SerializableObjectRecord>,
  hooks?: Hooks,
) =>
  defineTRPCPlugin({
    name: 'manual-trigger',
    hooks,
    handlers: ({ router, procedure }) => {
      return router({
        listTriggers: procedure
          .input(
            z.object({
              workflowId: z.string().brand('workflowId'),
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
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .mutation(({ input }) => {
            const extras = input.extras as MutationExtraContext;
            return callbacks.saveTrigger({
              ...input,
              extras,
              payloadSchema: input.payloadSchema as z.core.JSONSchema._JSONSchema | null,
            });
          }),
        deleteTrigger: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .mutation(({ input }) => {
            const extras = input.extras as MutationExtraContext;
            return callbacks.deleteTrigger({ ...input, extras });
          }),
      });
    },
  });

const manualTriggerHTTPPlugin = <TriggerExtraContext extends SerializableObjectRecord>(
  callbacks: PluginCallbacks<SerializableObjectRecord, TriggerExtraContext>,
) =>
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
      const extraContext = await callbacks.preCheck(input.data);
      const workflowContext: WorkflowContext = {
        workflowId: input.data.workflowId,
        trigger: {
          type: 'manual',
          id: `manual:${input.data.nodeId ?? input.data.workflowId}`,
          data: (input.data.data as SerializableObjectRecord | null) ?? null,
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
  MutationExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
  TriggerExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
>(
  callbacks: PluginCallbacks<MutationExtraContext, TriggerExtraContext>,
  hooks?: Hooks,
) => [
  manualTriggerTRPCPlugin(
    callbacks as PluginCallbacks<MutationExtraContext, SerializableObjectRecord>,
    hooks,
  ),
  manualTriggerHTTPPlugin(
    callbacks as PluginCallbacks<SerializableObjectRecord, TriggerExtraContext>,
  ),
];

export type ManualTriggerPlugin = ReturnType<typeof manualTriggerTRPCPlugin>;
