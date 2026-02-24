import { createHash } from 'node:crypto';

import { z } from 'zod';

import {
  toWorkflowTriggerContext,
  workflowTriggerInvocationInputSchema,
  type EventWorkflowTriggerLookup,
  type HttpWorkflowTriggerLookup,
  type WorkflowTriggerContext,
} from './types';

import type { WorkflowId } from '@hardik-jain/workflow-editor-core';

const SHA256_DIGEST = 'sha256';
const WORKFLOW_NOT_FOUND = 'Workflow not found';

const manualRouteInputSchema = z.object({
  id: z.string().brand('workflowId'),
  trigger: workflowTriggerInvocationInputSchema.optional(),
});

const httpRouteParamsSchema = z.object({
  triggerKey: z.string().min(1),
});

const emitWorkflowEventInputSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  eventName: z.string().min(1),
});

const objectRecordOrNull = (value: unknown): Record<string, unknown> | null => {
  if (value === undefined || value === null || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  return value as Record<string, unknown>;
};

const mergePayload = (
  defaults: Record<string, unknown> | null,
  payload: Record<string, unknown> | null,
): Record<string, unknown> | null => {
  if (defaults === null && payload === null) {
    return null;
  }

  return {
    ...(defaults ?? {}),
    ...(payload ?? {}),
  };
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

const parseBody = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
};

const parseRequestPayload = async (request: Request): Promise<Record<string, unknown> | null> => {
  const requestBody = await parseBody(request);
  if (requestBody === undefined) {
    return null;
  }

  return objectRecordOrNull(requestBody);
};

const defaultIsWorkflowNotFoundError = (error: unknown): boolean => {
  return error instanceof Error && error.message === WORKFLOW_NOT_FOUND;
};

export type WorkflowTriggerRunCallback = (
  workflowId: WorkflowId,
  trigger: WorkflowTriggerContext,
) => Promise<string>;

export interface ManualWorkflowTriggerRouteCallbacks {
  isWorkflowNotFoundError?: (error: unknown) => boolean;
  runWorkflow: WorkflowTriggerRunCallback;
}

export interface HttpWorkflowTriggerRouteCallbacks {
  findHttpTriggerByHashedKey: (triggerKeyHash: string) => Promise<HttpWorkflowTriggerLookup | null>;
  isWorkflowNotFoundError?: (error: unknown) => boolean;
  runWorkflow: WorkflowTriggerRunCallback;
}

type HttpRouteContext = {
  params: Promise<{ triggerKey: string }> | { triggerKey: string };
};

export interface EmitWorkflowEventInput {
  data?: Record<string, unknown> | null;
  eventName: string;
}

export interface EmitWorkflowEventCallbacks {
  listEnabledEventTriggersByEventName: (eventName: string) => Promise<EventWorkflowTriggerLookup[]>;
  runWorkflow: WorkflowTriggerRunCallback;
}

export const hashWorkflowTriggerKey = (triggerKey: string): string => {
  return createHash(SHA256_DIGEST).update(triggerKey).digest('hex');
};

export const createManualWorkflowTriggerRouteHandler = (
  callbacks: ManualWorkflowTriggerRouteCallbacks,
) => {
  const isWorkflowNotFoundError =
    callbacks.isWorkflowNotFoundError ?? defaultIsWorkflowNotFoundError;

  return async (request: Request): Promise<Response> => {
    const requestBody = await parseBody(request);
    if (requestBody === undefined) {
      return new Response('Invalid JSON body', { status: 400 });
    }

    const input = manualRouteInputSchema.safeParse(requestBody);
    if (!input.success) {
      return new Response(input.error.message, { status: 400 });
    }

    try {
      const eventId = await callbacks.runWorkflow(
        input.data.id,
        toWorkflowTriggerContext(input.data.id, input.data.trigger),
      );

      return Response.json({
        eventId,
        success: true,
      });
    } catch (error) {
      if (isWorkflowNotFoundError(error)) {
        return new Response(WORKFLOW_NOT_FOUND, { status: 404 });
      }

      return Response.json(
        { error: `Failed to trigger workflow : ${(error as Error).message}` },
        { status: 500 },
      );
    }
  };
};

export const createHttpWorkflowTriggerRouteHandler = (
  callbacks: HttpWorkflowTriggerRouteCallbacks,
) => {
  const isWorkflowNotFoundError =
    callbacks.isWorkflowNotFoundError ?? defaultIsWorkflowNotFoundError;

  return async (request: Request, context: HttpRouteContext): Promise<Response> => {
    const parsedParams = httpRouteParamsSchema.safeParse(await context.params);

    if (!parsedParams.success) {
      return new Response(parsedParams.error.message, { status: 400 });
    }

    const trigger = await callbacks.findHttpTriggerByHashedKey(
      hashWorkflowTriggerKey(parsedParams.data.triggerKey),
    );

    if (trigger === null) {
      return new Response('Trigger not found', { status: 404 });
    }

    try {
      const requestPayload = await parseRequestPayload(request);
      const mergedPayload = mergePayload(trigger.payload, requestPayload);
      const validatedPayload = validatePayloadWithSchema(trigger.payloadSchema, mergedPayload);
      const payload = trigger.payloadSchema === null ? mergedPayload : validatedPayload;

      if (trigger.payloadSchema !== null && payload === null) {
        return Response.json(
          {
            error: 'Failed to trigger workflow: Invalid trigger payload',
          },
          { status: 400 },
        );
      }

      const eventId = await callbacks.runWorkflow(
        trigger.flowId,
        toWorkflowTriggerContext(trigger.flowId, {
          data: payload,
          id: trigger.id,
          name: trigger.name,
          type: 'http',
        }),
      );

      return Response.json({
        eventId,
        success: true,
      });
    } catch (error) {
      if (isWorkflowNotFoundError(error)) {
        return new Response(WORKFLOW_NOT_FOUND, { status: 404 });
      }

      return Response.json(
        {
          error: `Failed to trigger workflow: ${(error as Error).message}`,
        },
        { status: 400 },
      );
    }
  };
};

export const emitWorkflowEventWithCallbacks = async (
  input: EmitWorkflowEventInput,
  callbacks: EmitWorkflowEventCallbacks,
) => {
  const parsedInput = emitWorkflowEventInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.message);
  }

  const triggerRows = await callbacks.listEnabledEventTriggersByEventName(
    parsedInput.data.eventName,
  );
  const eventIds: string[] = [];

  for (const trigger of triggerRows) {
    const triggerPayload = {
      ...(trigger.payload ?? {}),
      ...(parsedInput.data.data ?? {}),
    };
    const normalizedPayload = validatePayloadWithSchema(trigger.payloadSchema, triggerPayload);

    if (normalizedPayload === null) {
      continue;
    }

    if (!isEventFilterMatch(trigger.eventFilter, normalizedPayload)) {
      continue;
    }

    const eventId = await callbacks.runWorkflow(
      trigger.flowId,
      toWorkflowTriggerContext(trigger.flowId, {
        data: normalizedPayload,
        eventName: parsedInput.data.eventName,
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
