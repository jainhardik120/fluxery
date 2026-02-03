import type { createCaller } from '@/server/routers';

import { NodeType } from './node-types';

import type { NodeInput, NodeOutput } from './node-schemas';

export const nodeFns: {
  [K in NodeType]: (
    input: NodeInput<K>,
    caller: ReturnType<typeof createCaller>,
  ) => Promise<NodeOutput<K>> | NodeOutput<K>;
} = {
  [NodeType.SumArrayElements]: (input) => {
    const sum = Object.values(input.elements).reduce((acc, v) => acc + v, 0);
    return { sum };
  },

  [NodeType.GreaterThan]: (input) => {
    return { greaterThan: input.a > input.b };
  },

  [NodeType.SubtractNumbers]: (input) => {
    return { result: input.a - input.b };
  },
  [NodeType.CurrentDate]: () => {
    return { result: new Date().getTime() };
  },
};
