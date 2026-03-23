import { type EventTriggerDefinition, type EventTriggerDefinitions } from './event-trigger-handler';

import type { MaybePromise, SerializableObjectRecord } from '@fluxery/core';
import type { z } from 'zod';

type EventTriggerTarget<ExecutionContext extends SerializableObjectRecord> = {
  dedupeKey: string;
  nodeId: string;
  executionContext: ExecutionContext;
};

type EventTriggerWorkflowCallback<ExecutionContext extends SerializableObjectRecord> = (
  input: ExecutionContext & {
    trigger: {
      type: string;
      id: string;
      eventName: string;
      data?: SerializableObjectRecord | null;
    };
  },
) => Promise<string>;

const dedupeTargets = <ExecutionContext extends SerializableObjectRecord>(
  targets: EventTriggerTarget<ExecutionContext>[],
): EventTriggerTarget<ExecutionContext>[] => {
  const seen = new Set<string>();
  const deduped: EventTriggerTarget<ExecutionContext>[] = [];

  for (const target of targets) {
    if (seen.has(target.dedupeKey)) {
      continue;
    }
    seen.add(target.dedupeKey);
    deduped.push(target);
  }

  return deduped;
};

export const defineEventTriggerPlugin = <
  const TEvents extends Record<string, EventTriggerDefinition>,
  ExecutionContext extends SerializableObjectRecord,
>({
  events,
  getTargetsFromEventName,
  triggerWorkflow,
}: {
  events: TEvents;
  getTargetsFromEventName: (
    eventName: Extract<keyof TEvents, string>,
  ) => MaybePromise<EventTriggerTarget<ExecutionContext>[]>;
  triggerWorkflow: EventTriggerWorkflowCallback<ExecutionContext>;
}) => {
  const sendEvent = async <TEventName extends Extract<keyof TEvents, string>>(
    eventName: TEventName,
    data: z.input<TEvents[TEventName]['dataSchema']>,
  ) => {
    const definition = events[eventName];
    if (definition === undefined) {
      throw new Error(`Event "${eventName}" is not registered`);
    }

    const parsedData = definition.dataSchema.safeParse(data);
    if (!parsedData.success) {
      throw new Error(parsedData.error.message);
    }

    const targets = dedupeTargets(await getTargetsFromEventName(eventName));
    const eventIds: string[] = [];

    for (const target of targets) {
      const eventId = await triggerWorkflow({
        ...target.executionContext,
        trigger: {
          data: parsedData.data as SerializableObjectRecord,
          eventName,
          id: `event:${target.nodeId}`,
          type: 'event',
        },
      });
      eventIds.push(eventId);
    }

    return {
      dispatchedCount: eventIds.length,
      eventIds,
    };
  };

  return {
    sendEvent,
  };
};

export type { EventTriggerDefinitions };
