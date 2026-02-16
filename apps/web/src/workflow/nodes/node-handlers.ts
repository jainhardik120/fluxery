import {
  CombineObjectNodeHandler,
  RunCodeNodeHandler,
  SpreadObjectNodeHandler,
  type NodeHandlerRegistry,
} from '@hardik-jain/workflow-editor';

import { NodeType } from './node-types';

export const nodeHandlers = {
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
} as const satisfies NodeHandlerRegistry;
