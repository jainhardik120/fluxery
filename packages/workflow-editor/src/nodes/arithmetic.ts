import {
  defineNodeFunctions,
  defineNodeSchema,
  defineNodeSchemaRegistry,
} from '@workflow-editor/core/utils';
import { z } from 'zod';

export const ArithmeticNodeSchemas = defineNodeSchemaRegistry({
  add: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Adds two numbers',
  }),
  subtract: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Subtracts the second number from the first',
  }),
  multiply: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Multiplies two numbers',
  }),
  divide: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Divides the first number by the second',
  }),
  modulo: defineNodeSchema({
    input: z.object({ a: z.number(), b: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Returns the remainder of dividing the first number by the second',
  }),
  power: defineNodeSchema({
    input: z.object({ base: z.number(), exponent: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Raises the base to the power of the exponent',
  }),
  squareRoot: defineNodeSchema({
    input: z.object({ value: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Calculates the square root of a number',
  }),
  absolute: defineNodeSchema({
    input: z.object({ value: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Returns the absolute value of a number',
  }),
  round: defineNodeSchema({
    input: z.object({ value: z.number(), decimals: z.number().optional() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Rounds a number to the specified number of decimal places',
  }),
  floor: defineNodeSchema({
    input: z.object({ value: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Rounds a number down to the nearest integer',
  }),
  ceil: defineNodeSchema({
    input: z.object({ value: z.number() }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Rounds a number up to the nearest integer',
  }),
  min: defineNodeSchema({
    input: z.object({ values: z.array(z.number()) }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Returns the minimum value from an array of numbers',
  }),
  max: defineNodeSchema({
    input: z.object({ values: z.array(z.number()) }),
    output: z.object({ result: z.number() }),
    category: 'Arithmetic',
    description: 'Returns the maximum value from an array of numbers',
  }),
});

export const ArithmeticNodeFunctions = defineNodeFunctions<typeof ArithmeticNodeSchemas>({
  add: (input) => ({ result: input.a + input.b }),
  subtract: (input) => ({ result: input.a - input.b }),
  multiply: (input) => ({ result: input.a * input.b }),
  divide: (input) => {
    if (input.b === 0) throw new Error('Division by zero');
    return { result: input.a / input.b };
  },
  modulo: (input) => {
    if (input.b === 0) throw new Error('Modulo by zero');
    return { result: input.a % input.b };
  },
  power: (input) => ({ result: Math.pow(input.base, input.exponent) }),
  squareRoot: (input) => {
    if (input.value < 0) throw new Error('Cannot calculate square root of a negative number');
    return { result: Math.sqrt(input.value) };
  },
  absolute: (input) => ({ result: Math.abs(input.value) }),
  round: (input) => {
    const decimals = input.decimals ?? 0;
    const DECIMAL_BASE = 10;
    const multiplier = Math.pow(DECIMAL_BASE, decimals);
    return { result: Math.round(input.value * multiplier) / multiplier };
  },
  floor: (input) => ({ result: Math.floor(input.value) }),
  ceil: (input) => ({ result: Math.ceil(input.value) }),
  min: (input) => {
    if (input.values.length === 0) throw new Error('Cannot find minimum of an empty array');
    return { result: Math.min(...input.values) };
  },
  max: (input) => {
    if (input.values.length === 0) throw new Error('Cannot find maximum of an empty array');
    return { result: Math.max(...input.values) };
  },
});
