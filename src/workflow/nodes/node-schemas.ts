import { z } from 'zod';

import { NodeCategory, NodeType } from './node-types';

export const nodeSchemas = {
  [NodeType.SumArrayElements]: {
    input: z.object({ elements: z.union([z.record(z.string(), z.number()), z.array(z.number())]) }),
    output: z.object({ sum: z.number() }),
    category: NodeCategory.Aggregation,
    description: 'Calculates the sum of all elements in an array or record of numbers',
    events: {},
  },
  [NodeType.GreaterThan]: {
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ greaterThan: z.boolean() }),
    category: NodeCategory.Condition,
    description:
      'Compares two numbers and returns true if the first number is greater than the second',
    events: {},
  },
  [NodeType.SubtractNumbers]: {
    input: z.object({
      a: z.number(),
      b: z.number(),
    }),
    output: z.object({
      result: z.number(),
    }),
    category: NodeCategory.Math,
    description: 'Subtracts the second number from the first number and returns the result',
    events: {},
  },
  [NodeType.CurrentDate]: {
    input: z.object({}),
    output: z.object({
      result: z.number(),
    }),
    category: NodeCategory.Date,
    description: 'Returns the current date as a Unix timestamp in milliseconds',
    events: {},
  },
} as const;

export type NodeSchemas = typeof nodeSchemas;
export type NodeInput<T extends NodeType> = z.infer<NodeSchemas[T]['input']>;
export type NodeOutput<T extends NodeType> = z.infer<NodeSchemas[T]['output']>;
