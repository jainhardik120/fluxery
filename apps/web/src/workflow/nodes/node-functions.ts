import {
  ArithmeticNodeFunctions,
  ConditionalNodeFunctions,
  StringNodeFunctions,
  ArrayNodeFunctions,
  LogicNodeFunctions,
  DateTimeNodeFunctions,
  HttpNodeFunctions,
} from '@hardik-jain/workflow-editor';
import { defineNodeFunctions } from '@hardik-jain/workflow-editor/core/utils';

import type { createCaller } from '@/server/routers';
import type { WorkflowTriggerContext } from '@/workflow/triggers/types';

import { NodeType } from './node-types';

import type { nodeSchemas } from './node-schemas';

const toTriggerData = (
  data: Record<string, unknown> | null,
  fallbackData: Record<string, unknown>,
): Record<string, unknown> => {
  if (data === null) {
    return fallbackData;
  }

  return data;
};

const toTriggerOutput = (
  context: {
    trigger: WorkflowTriggerContext;
  },
  options: {
    active: boolean;
    fallbackData: Record<string, unknown>;
  },
) => {
  return {
    active: options.active,
    data: options.active ? toTriggerData(context.trigger.data, options.fallbackData) : {},
    eventName: context.trigger.eventName ?? '',
    triggerId: context.trigger.id,
    triggerName: context.trigger.name,
    triggerType: context.trigger.type,
  };
};

export const nodeFns = defineNodeFunctions<
  typeof nodeSchemas,
  {
    userId: string;
    caller: ReturnType<typeof createCaller>;
    trigger: WorkflowTriggerContext;
  }
>({
  ...ArithmeticNodeFunctions,
  ...ConditionalNodeFunctions,
  ...StringNodeFunctions,
  ...ArrayNodeFunctions,
  ...LogicNodeFunctions,
  ...DateTimeNodeFunctions,
  ...HttpNodeFunctions,
  [NodeType.ManualTrigger]: (input, context) => {
    const active = input.enabled && context.trigger.type === 'manual';

    return toTriggerOutput(context, {
      active,
      fallbackData: input.payload,
    });
  },
  [NodeType.CronTrigger]: (input, context) => {
    const active = input.enabled && context.trigger.type === 'cron';

    return toTriggerOutput(context, {
      active,
      fallbackData: input.payload,
    });
  },
  [NodeType.HttpTrigger]: (input, context) => {
    const active = input.enabled && context.trigger.type === 'http';

    return toTriggerOutput(context, {
      active,
      fallbackData: input.payload,
    });
  },
  [NodeType.EventTrigger]: (input, context) => {
    const eventNameMatches =
      input.eventName.trim().length === 0 || input.eventName === (context.trigger.eventName ?? '');
    const active = input.enabled && context.trigger.type === 'event' && eventNameMatches;

    return toTriggerOutput(context, {
      active,
      fallbackData: input.payload,
    });
  },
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
