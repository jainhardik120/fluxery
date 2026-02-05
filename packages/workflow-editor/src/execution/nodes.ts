import type { NodeFunctions, NodeSchemas, NodeDefinition } from '../types';
import type { z } from 'zod';

export const createNode = <I extends z.ZodType, O extends z.ZodType>(
  node: NodeDefinition<I, O>,
): NodeDefinition<I, O> => node;

export const nodes = <S extends NodeSchemas>(nodeSchemas: S, nodeFunctions: NodeFunctions<S>) =>
  Object.fromEntries(
    Object.entries(nodeSchemas).map(([type, schema]) => [
      type,
      createNode({
        input: schema.input,
        output: schema.output,
        fn: nodeFunctions[type] as unknown as (
          input: z.infer<typeof schema.input>,
        ) => Promise<z.infer<typeof schema.output>> | z.infer<typeof schema.output>,
      }),
    ]),
  ) as Record<string, NodeDefinition<z.ZodType, z.ZodType>>;
