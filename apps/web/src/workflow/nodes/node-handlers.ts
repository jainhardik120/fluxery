import { defineNodeHandlerRegistry } from '@fluxery/core/utils';
import { RunCodeNodeHandler } from '@fluxery/plugins/code-runner';
import {
  CronTriggerNodeHandler,
  EventTriggerNodeHandler,
  HttpTriggerNodeHandler,
  ManualTriggerNodeHandler,
} from '@fluxery/plugins/triggers';
import {
  CombineObjectNodeHandler,
  MergeAnyNodeHandler,
  SpreadObjectNodeHandler,
} from '@fluxery/schemas';

import { NodeType } from './node-types';

import { workflowEventDefinitions } from '../triggers/event-definitions';

export const nodeHandlers = defineNodeHandlerRegistry({
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
  [NodeType.MergeAny]: new MergeAnyNodeHandler(),
  'trigger-manual': new ManualTriggerNodeHandler(),
  'trigger-cron': new CronTriggerNodeHandler(),
  'trigger-event': new EventTriggerNodeHandler(workflowEventDefinitions),
  'trigger-http': new HttpTriggerNodeHandler(),
});
