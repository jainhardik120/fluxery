import {
  defineNodeSchema,
  defineNodeSchemaRegistry,
} from '@hardik-jain/workflow-editor-core/utils';
import { WorkflowTriggerNodeSchemas } from '@hardik-jain/workflow-editor-plugins/triggers';
import {
  ArithmeticNodeSchemas,
  ConditionalNodeSchemas,
  StringNodeSchemas,
  ArrayNodeSchemas,
  LogicNodeSchemas,
  DateTimeNodeSchemas,
  HttpNodeSchemas,
} from '@hardik-jain/workflow-editor-schemas';
import { z } from 'zod';

import { NodeCategory, NodeType } from './node-types';

export const nodeSchemas = defineNodeSchemaRegistry({
  ...ArithmeticNodeSchemas,
  ...ConditionalNodeSchemas,
  ...StringNodeSchemas,
  ...ArrayNodeSchemas,
  ...LogicNodeSchemas,
  ...DateTimeNodeSchemas,
  ...HttpNodeSchemas,
  ...WorkflowTriggerNodeSchemas,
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
