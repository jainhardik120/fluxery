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

import type { SerializableObjectRecord } from '@fluxery/core';

import { workflowEventDefinitions } from '../triggers/event-definitions';

export const nodeHandlers = defineNodeHandlerRegistry<{
  trigger: {
    type: string;
    id: string;
    data?: SerializableObjectRecord | null;
    eventName?: string;
  };
}>({
  [NodeType.RunCode]: new RunCodeNodeHandler(),
  [NodeType.SpreadObject]: new SpreadObjectNodeHandler(),
  [NodeType.CombineObject]: new CombineObjectNodeHandler(),
  [NodeType.MergeAny]: new MergeAnyNodeHandler(),
  'trigger-manual': new ManualTriggerNodeHandler(),
  'trigger-cron': new CronTriggerNodeHandler(),
  'trigger-event': new EventTriggerNodeHandler(workflowEventDefinitions),
  'trigger-http': new HttpTriggerNodeHandler(),
});
