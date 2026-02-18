import {
  ArithmeticNodeSchemas,
  ConditionalNodeSchemas,
  StringNodeSchemas,
  ArrayNodeSchemas,
  LogicNodeSchemas,
  DateTimeNodeSchemas,
  HttpNodeSchemas,
} from '@hardik-jain/workflow-editor';
import {
  defineNodeSchema,
  defineNodeSchemaRegistry,
} from '@hardik-jain/workflow-editor/core/utils';
import { z } from 'zod';

import { NodeCategory, NodeType } from './node-types';

const TriggerTypeSchema = z.enum(['cron', 'manual', 'http', 'event']);
const TriggerOutputSchema = z.object({
  active: z.boolean(),
  data: z.record(z.string(), z.unknown()),
  eventName: z.string(),
  triggerId: z.string(),
  triggerName: z.string(),
  triggerType: TriggerTypeSchema,
});

export const nodeSchemas = defineNodeSchemaRegistry({
  ...ArithmeticNodeSchemas,
  ...ConditionalNodeSchemas,
  ...StringNodeSchemas,
  ...ArrayNodeSchemas,
  ...LogicNodeSchemas,
  ...DateTimeNodeSchemas,
  ...HttpNodeSchemas,
  [NodeType.ManualTrigger]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      name: z.string().default('Manual Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: NodeCategory.Trigger,
    description:
      'Entry trigger for manual runs. Emits trigger metadata and payload when the workflow is run manually.',
  }),
  [NodeType.CronTrigger]: defineNodeSchema({
    input: z.object({
      cronExpression: z.string().default(''),
      enabled: z.boolean().default(true),
      name: z.string().default('Cron Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: NodeCategory.Trigger,
    description:
      'Entry trigger for scheduler-based runs. Uses cronExpression to register periodic workflow runs.',
  }),
  [NodeType.HttpTrigger]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      httpKey: z.string().default(''),
      name: z.string().default('HTTP Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: NodeCategory.Trigger,
    description:
      'Entry trigger invoked via webhook endpoint using httpKey. Emits trigger metadata and request payload.',
  }),
  [NodeType.EventTrigger]: defineNodeSchema({
    input: z.object({
      enabled: z.boolean().default(true),
      eventFilter: z.record(z.string(), z.unknown()).default({}),
      eventName: z.string().default(''),
      name: z.string().default('Event Trigger'),
      payload: z.record(z.string(), z.unknown()).default({}),
      payloadSchema: z.record(z.string(), z.unknown()).default({}),
    }),
    output: TriggerOutputSchema,
    category: NodeCategory.Trigger,
    description:
      'Entry trigger invoked by internal app events. eventName identifies the event stream and eventFilter narrows matching.',
  }),
  [NodeType.SumArrayElements]: defineNodeSchema({
    input: z.object({ elements: z.union([z.record(z.string(), z.number()), z.array(z.number())]) }),
    output: z.object({ sum: z.number() }),
    category: NodeCategory.Aggregation,
    description: 'Calculates the sum of all elements in an array or record of numbers',
  }),
  [NodeType.GreaterThan]: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ greaterThan: z.boolean() }),
    category: NodeCategory.Condition,
    description:
      'Compares two numbers and returns true if the first number is greater than the second',
  }),
  [NodeType.SubtractNumbers]: defineNodeSchema({
    input: z.object({
      a: z.number(),
      b: z.number(),
    }),
    output: z.object({
      result: z.number(),
    }),
    category: NodeCategory.Math,
    description: 'Subtracts the second number from the first number and returns the result',
  }),
  [NodeType.CurrentDate]: defineNodeSchema({
    input: z.object({}),
    output: z.object({
      result: z.number(),
    }),
    category: NodeCategory.Date,
    description: 'Returns the current date as a Unix timestamp in milliseconds',
  }),
  [NodeType.CustomInput]: defineNodeSchema({
    input: z.object({
      value: z.string().meta({ specialField: 'example' }),
    }),
    output: z.object({
      result: z.enum(['value1', 'value2']),
    }),
    category: NodeCategory.Custom,
    description: 'A custom input node that accepts a string value',
  }),
  [NodeType.GenerateTicket]: defineNodeSchema({
    input: z.object({
      title: z.string(),
      description: z.string(),
    }),
    output: z.object({
      ticketId: z.string(),
    }),
    category: NodeCategory.Custom,
    description: 'Generates a support ticket with the given title and description',
    events: {
      ticketStatusUpdated: {
        description: 'Event emitted when the ticket status is updated',
        data: z.object({
          newStatus: z.enum(['junked', 'resolved', 'closed']),
        }),
      },
    },
  }),
});
