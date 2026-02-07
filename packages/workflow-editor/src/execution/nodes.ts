import type { NodeFunctions, NodeSchemas, NodeDefinition, ExecutionContext } from '../types';
import type { z } from 'zod';

export const nodes = <S extends NodeSchemas, Context extends ExecutionContext>(
  nodeSchemas: S,
  nodeFunctions: NodeFunctions<S, Context>,
) =>
  Object.fromEntries(
    Object.entries(nodeSchemas).map(([type, schema]) => [
      type,
      {
        input: schema.input,
        output: schema.output,
        fn: nodeFunctions[type] as unknown as (
          input: z.infer<typeof schema.input>,
          context: Context,
        ) => Promise<z.infer<typeof schema.output>> | z.infer<typeof schema.output>,
      },
    ]),
  ) as Record<string, NodeDefinition<z.ZodType, z.ZodType, Context>>;
