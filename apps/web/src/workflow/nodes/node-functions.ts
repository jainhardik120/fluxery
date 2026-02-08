import { defineNodeFunctions } from '@workflow-editor';

import { NodeType } from './node-types';

import type { nodeSchemas } from './node-schemas';

export const nodeFns = defineNodeFunctions<
  typeof nodeSchemas,
  {
    userId: string;
  }
>({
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
  [NodeType.CustomInput]: (input) => {
    return { result: input.value };
  },
});
