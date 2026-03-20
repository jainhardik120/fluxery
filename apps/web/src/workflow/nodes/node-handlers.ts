import { defineNodeHandlerRegistry } from '@hardik-jain/workflow-editor-core/utils';
import { RunCodeNodeHandler } from '@hardik-jain/workflow-editor-plugins/code-runner';
import {
  CombineObjectNodeHandler,
  MergeAnyNodeHandler,
  SpreadObjectNodeHandler,
} from '@hardik-jain/workflow-editor-schemas';

import { NodeType } from './node-types';

export const nodeHandlers = defineNodeHandlerRegistry({
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
  [NodeType.MergeAny]: new MergeAnyNodeHandler(),
});
