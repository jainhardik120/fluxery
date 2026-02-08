import { z } from 'zod';

import { NodeCategory, NodeType } from './node-types';

import type { NodeSchemas } from '@workflow-editor';

export const nodeSchemas = {
  [NodeType.SumArrayElements]: {
    input: z.object({ elements: z.union([z.record(z.string(), z.number()), z.array(z.number())]) }),
    output: z.object({ sum: z.number() }),
    category: NodeCategory.Aggregation,
    description: 'Calculates the sum of all elements in an array or record of numbers',
  },
  [NodeType.GreaterThan]: {
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ greaterThan: z.boolean() }),
    category: NodeCategory.Condition,
    description:
      'Compares two numbers and returns true if the first number is greater than the second',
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
  },
  [NodeType.CurrentDate]: {
    input: z.object({}),
    output: z.object({
      result: z.number(),
    }),
    category: NodeCategory.Date,
    description: 'Returns the current date as a Unix timestamp in milliseconds',
  },
  [NodeType.CustomInput]: {
    input: z.object({
      value: z.string().meta({ specialField: 'example' }),
    }),
    output: z.object({
      result: z.string(),
    }),
    category: NodeCategory.Custom,
    description: 'A custom input node that accepts a string value',
  },
} as const satisfies NodeSchemas;
