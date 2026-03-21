import { type EventTriggerDefinition, type EventTriggerDefinitions } from './event-trigger-handler';

import type { SerializableObjectRecord, WorkflowTriggerContext } from '../types';
import type { MaybePromise, WorkflowId } from '@fluxery/core';
import type { z } from 'zod';

export type EventTriggerTarget = {
  workflowId: WorkflowId;
  nodeId: string;
};

export type EventTriggerWorkflowCallback = (input: {
  workflowId: WorkflowId;
  trigger: WorkflowTriggerContext;
}) => Promise<string>;

const dedupeTargets = (targets: EventTriggerTarget[]): EventTriggerTarget[] => {
  const seen = new Set<string>();
  const deduped: EventTriggerTarget[] = [];

  for (const target of targets) {
    const key = `${target.workflowId}:${target.nodeId}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(target);
  }

  return deduped;
};

export const defineEventTriggerPlugin = <
  const TEvents extends Record<string, EventTriggerDefinition>,
>({
  events,
  getWorkflowsFromEventName,
  triggerWorkflow,
}: {
  events: TEvents;
  getWorkflowsFromEventName: (
    eventName: Extract<keyof TEvents, string>,
  ) => MaybePromise<EventTriggerTarget[]>;
  triggerWorkflow: EventTriggerWorkflowCallback;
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

    const targets = dedupeTargets(await getWorkflowsFromEventName(eventName));
    const eventIds: string[] = [];

    for (const target of targets) {
      const eventId = await triggerWorkflow({
        workflowId: target.workflowId,
        trigger: {
          data: parsedData.data as SerializableObjectRecord,
          eventName,
          id: `event:${target.nodeId}`,
          name: definition.label ?? eventName,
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

export type { EventTriggerDefinition, EventTriggerDefinitions };
