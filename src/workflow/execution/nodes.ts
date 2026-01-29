import type { NodeType } from '../nodes/node-types';
import type { z } from 'zod';

import { nodeFns } from '../nodes/node-functions';
import { nodeSchemas } from '../nodes/node-schemas';
import { type NodeDefinition } from '../types';

export const createNode = <I extends z.ZodType, O extends z.ZodType>(
  node: NodeDefinition<I, O>,
): NodeDefinition<I, O> => node;

export const nodes = Object.fromEntries(
  Object.entries(nodeSchemas).map(([type, schema]) => [
    type,
    createNode({
      input: schema.input,
      output: schema.output,
      fn: nodeFns[type as NodeType] as unknown as (
        input: z.infer<typeof schema.input>,
      ) => Promise<z.infer<typeof schema.output>> | z.infer<typeof schema.output>,
    }),
  ]),
) as unknown as Record<NodeType, NodeDefinition<z.ZodType, z.ZodType>>;
