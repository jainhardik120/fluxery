import { defineNodeFunctions } from '@hardik-jain/workflow-editor-core/utils';
import { createWorkflowTriggerNodeFunctions } from '@hardik-jain/workflow-editor-plugins';
import {
  ArithmeticNodeFunctions,
  ConditionalNodeFunctions,
  StringNodeFunctions,
  ArrayNodeFunctions,
  LogicNodeFunctions,
  DateTimeNodeFunctions,
  HttpNodeFunctions,
} from '@hardik-jain/workflow-editor-schemas';

import type { createCaller } from '@/server/routers';

import { NodeType } from './node-types';

import type { nodeSchemas } from './node-schemas';
import type { WorkflowTriggerContext } from '@hardik-jain/workflow-editor-plugins/triggers';

export const nodeFns = defineNodeFunctions<
  typeof nodeSchemas,
  {
    userId: string;
    caller: ReturnType<typeof createCaller>;
    trigger: WorkflowTriggerContext;
    invokeTimestamp: Date;
  }
>({
  ...ArithmeticNodeFunctions,
  ...ConditionalNodeFunctions,
  ...StringNodeFunctions,
  ...ArrayNodeFunctions,
  ...LogicNodeFunctions,
  ...DateTimeNodeFunctions,
  ...HttpNodeFunctions,
  ...createWorkflowTriggerNodeFunctions<{
    userId: string;
    caller: ReturnType<typeof createCaller>;
    trigger: WorkflowTriggerContext;
  }>(),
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
    return { result: input.value as 'value1' | 'value2' };
  },
  [NodeType.GenerateTicket]: (_input, _context, events, logger) => {
    const randomId = crypto.getRandomValues(new Uint32Array(1))[0];
    const ticketId = `TICKET-${randomId}`;
    logger.info(`Events : ${JSON.stringify(events)}`);
    return { ticketId };
  },
});
