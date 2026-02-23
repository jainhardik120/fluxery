import {
  CombineObjectNodeHandler,
  MergeAnyNodeHandler,
  RunCodeNodeHandler,
  SpreadObjectNodeHandler,
} from '@hardik-jain/workflow-editor';
import { defineNodeHandlerRegistry } from '@hardik-jain/workflow-editor/core/utils';

import { NodeType } from './node-types';

export const nodeHandlers = defineNodeHandlerRegistry({
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
  [NodeType.MergeAny]: new MergeAnyNodeHandler(),
});
