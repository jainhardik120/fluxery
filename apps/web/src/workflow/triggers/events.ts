import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flowTriggers } from '@/db/schema';

import { runWorkflowFromTrigger } from './run-workflow';
import { toWorkflowTriggerContext } from './types';

interface EmitWorkflowEventInput {
  data?: Record<string, unknown> | null;
  eventName: string;
}

const objectRecordOrNull = (value: unknown): Record<string, unknown> | null => {
  if (value === undefined || value === null || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  return value as Record<string, unknown>;
};

const validatePayloadWithSchema = (
  payloadSchema: Record<string, unknown> | null,
  payload: Record<string, unknown> | null,
): Record<string, unknown> | null => {
  if (payloadSchema === null) {
    return payload;
  }

  const validator = z.fromJSONSchema(payloadSchema as z.core.JSONSchema.JSONSchema);
  const validationResult = validator.safeParse(payload ?? {});

  if (!validationResult.success) {
    return null;
  }

  return objectRecordOrNull(validationResult.data);
};

const isEventFilterMatch = (
  filter: Record<string, unknown> | null,
  payload: Record<string, unknown> | null,
): boolean => {
  if (filter === null) {
    return true;
  }

  if (payload === null) {
    return false;
  }

  return Object.entries(filter).every(([key, value]) => payload[key] === value);
};

export const emitWorkflowEvent = async (input: EmitWorkflowEventInput) => {
  const triggerRows = await db
    .select({
      eventFilter: flowTriggers.eventFilter,
      flowId: flowTriggers.flowId,
      id: flowTriggers.id,
      name: flowTriggers.name,
      payload: flowTriggers.payload,
      payloadSchema: flowTriggers.payloadSchema,
    })
    .from(flowTriggers)
    .where(
      and(
        eq(flowTriggers.type, 'event'),
        eq(flowTriggers.enabled, true),
        eq(flowTriggers.eventName, input.eventName),
      ),
    );

  const eventIds: string[] = [];

  for (const trigger of triggerRows) {
    const triggerPayload = {
      ...(objectRecordOrNull(trigger.payload) ?? {}),
      ...(input.data ?? {}),
    };

    const normalizedPayload = validatePayloadWithSchema(
      objectRecordOrNull(trigger.payloadSchema),
      triggerPayload,
    );

    if (!isEventFilterMatch(objectRecordOrNull(trigger.eventFilter), normalizedPayload)) {
      continue;
    }

    if (normalizedPayload === null) {
      continue;
    }

    const eventId = await runWorkflowFromTrigger(
      trigger.flowId,
      toWorkflowTriggerContext(trigger.flowId, {
        data: normalizedPayload,
        eventName: input.eventName,
        id: trigger.id,
        name: trigger.name,
        type: 'event',
      }),
    );

    eventIds.push(eventId);
  }

  return {
    dispatchedCount: eventIds.length,
    eventIds,
  };
};
