import {
  defineNodeFunctions,
  defineNodeSchema,
  defineNodeSchemaRegistry,
} from '@fluxery/core/utils';
import { z } from 'zod';

import type { WorkflowTriggerNodeContext } from './types';

export const WorkflowTriggerNodeTypes = {
  Cron: 'trigger-cron',
  Event: 'trigger-event',
  Http: 'trigger-http',
  Manual: 'trigger-manual',
} as const;

export type WorkflowTriggerNodeType =
  (typeof WorkflowTriggerNodeTypes)[keyof typeof WorkflowTriggerNodeTypes];

const TRIGGER_CATEGORY = 'trigger';

const TriggerTypeSchema = z.enum(['cron', 'manual', 'http', 'event']);

const TriggerOutputSchema = z.object({
  active: z.boolean(),
  data: z.record(z.string(), z.unknown()),
  eventName: z.string(),
  triggerId: z.string(),
  triggerName: z.string(),
  triggerType: TriggerTypeSchema,
});

export const WorkflowTriggerNodeSchemas = defineNodeSchemaRegistry({
  [WorkflowTriggerNodeTypes.Http]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      httpKey: z.string().default(''),
      name: z.string().default('HTTP Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: TRIGGER_CATEGORY,
    description:
      'Entry trigger invoked via webhook endpoint using httpKey. Emits trigger metadata and request payload.',
  }),
});

const toTriggerData = (
  data: Record<string, unknown> | null,
  fallbackData: Record<string, unknown>,
): Record<string, unknown> => {
  if (data === null) {
    return fallbackData;
  }

  return data;
};

const toTriggerOutput = (
  context: WorkflowTriggerNodeContext,
  options: {
    active: boolean;
    fallbackData: Record<string, unknown>;
  },
) => {
  return {
    active: options.active,
    data: options.active ? toTriggerData(context.trigger.data, options.fallbackData) : {},
    eventName: context.trigger.eventName ?? '',
    triggerId: context.trigger.id,
    triggerName: context.trigger.name ?? '',
    triggerType: context.trigger.type,
  };
};

export const createWorkflowTriggerNodeFunctions = <
  Context extends WorkflowTriggerNodeContext,
>() => {
  return defineNodeFunctions<typeof WorkflowTriggerNodeSchemas, Context>({
    [WorkflowTriggerNodeTypes.Http]: (input, context) => {
      const active = input.enabled && context.trigger.type === 'http';

      return toTriggerOutput(context, {
        active,
        fallbackData: input.payload,
      });
    },
  });
};
