import { defineNodeHandlerRegistry } from '@fluxery/core/utils';
import { RunCodeNodeHandler } from '@fluxery/plugins/code-runner';
import {
  CombineObjectNodeHandler,
  MergeAnyNodeHandler,
  SpreadObjectNodeHandler,
} from '@fluxery/schemas';

import { NodeType } from './node-types';

export const nodeHandlers = defineNodeHandlerRegistry({
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
  [NodeType.MergeAny]: new MergeAnyNodeHandler(),
});
