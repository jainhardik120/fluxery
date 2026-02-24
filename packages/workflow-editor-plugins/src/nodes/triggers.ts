import {
  defineNodeFunctions,
  defineNodeSchema,
  defineNodeSchemaRegistry,
} from '@hardik-jain/workflow-editor-core/utils';
import { z } from 'zod';

import type { WorkflowTriggerContext } from '@hardik-jain/workflow-editor-inngest-backend/triggers';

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
  [WorkflowTriggerNodeTypes.Manual]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      name: z.string().default('Manual Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: TRIGGER_CATEGORY,
    description:
      'Entry trigger for manual runs. Emits trigger metadata and payload when the workflow is run manually.',
  }),
  [WorkflowTriggerNodeTypes.Cron]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      name: z.string().default('Cron Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: TRIGGER_CATEGORY,
    description:
      'Entry trigger for scheduler-based runs. Uses cronExpression to register periodic workflow runs.',
    configurationFields: [
      {
        key: 'cronExpression',
        label: 'Cron Schedule',
        description: 'Define the cron schedule for this trigger.',
        editor: 'cronBuilder',
        defaultValue: '',
      },
    ],
  }),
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
  [WorkflowTriggerNodeTypes.Event]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      eventFilter: z.record(z.string(), z.unknown()).default({}),
      eventName: z.string().default(''),
      name: z.string().default('Event Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: TRIGGER_CATEGORY,
    description:
      'Entry trigger invoked by internal app events. eventName identifies the event stream and eventFilter narrows matching.',
  }),
});

export interface WorkflowTriggerNodeContext {
  trigger: WorkflowTriggerContext;
}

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
    triggerName: context.trigger.name,
    triggerType: context.trigger.type,
  };
};

export const createWorkflowTriggerNodeFunctions = <
  Context extends WorkflowTriggerNodeContext,
>() => {
  return defineNodeFunctions<typeof WorkflowTriggerNodeSchemas, Context>({
    [WorkflowTriggerNodeTypes.Manual]: (input, context) => {
      const active = input.enabled && context.trigger.type === 'manual';

      return toTriggerOutput(context, {
        active,
        fallbackData: input.payload,
      });
    },
    [WorkflowTriggerNodeTypes.Cron]: (input, context) => {
      const active = input.enabled && context.trigger.type === 'cron';

      return toTriggerOutput(context, {
        active,
        fallbackData: input.payload,
      });
    },
    [WorkflowTriggerNodeTypes.Http]: (input, context) => {
      const active = input.enabled && context.trigger.type === 'http';

      return toTriggerOutput(context, {
        active,
        fallbackData: input.payload,
      });
    },
    [WorkflowTriggerNodeTypes.Event]: (input, context) => {
      const eventNameMatches =
        input.eventName.trim().length === 0 ||
        input.eventName === (context.trigger.eventName ?? '');
      const active = input.enabled && context.trigger.type === 'event' && eventNameMatches;

      return toTriggerOutput(context, {
        active,
        fallbackData: input.payload,
      });
    },
  });
};
