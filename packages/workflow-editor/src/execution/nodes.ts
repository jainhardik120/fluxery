import type {
  NodeFunctions,
  NodeSchemas,
  NodeDefinition,
  ExecutionContext,
  NodeFunction,
  NodeEvent,
} from '../types';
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
        events: schema.events ?? ({} as Record<string, NodeEvent>),
        fn: nodeFunctions[type] as unknown as NodeFunction<S, typeof type, Context>,
      },
    ]),
  ) as unknown as Record<
    string,
    NodeDefinition<S, z.ZodType, z.ZodType, Context, Record<string, NodeEvent> | undefined>
  >;
