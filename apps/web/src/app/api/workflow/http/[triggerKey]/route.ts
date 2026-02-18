import { createHash } from 'crypto';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flowTriggers } from '@/db/schema';
import { runWorkflowFromTrigger } from '@/workflow/triggers/run-workflow';
import { toWorkflowTriggerContext } from '@/workflow/triggers/types';

const SHA256_DIGEST = 'sha256';
const HTTP_TRIGGER_TYPE = 'http';

const paramsSchema = z.object({
  triggerKey: z.string().min(1),
});

const objectRecordOrNull = (value: unknown): Record<string, unknown> | null => {
  if (value === undefined || value === null || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  return value as Record<string, unknown>;
};

const hashTriggerKey = (triggerKey: string): string => {
  return createHash(SHA256_DIGEST).update(triggerKey).digest('hex');
};

const mergePayload = (
  defaults: Record<string, unknown> | null,
  requestPayload: Record<string, unknown> | null,
): Record<string, unknown> | null => {
  if (defaults === null && requestPayload === null) {
    return null;
  }

  return {
    ...(defaults ?? {}),
    ...(requestPayload ?? {}),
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
    throw new Error(`Invalid trigger payload: ${validationResult.error.message}`);
  }

  const validatedPayload = objectRecordOrNull(validationResult.data);
  if (validatedPayload === null) {
    throw new Error('Trigger payload schema must resolve to an object payload');
  }

  return validatedPayload;
};

const parseRequestPayload = async (request: Request): Promise<Record<string, unknown> | null> => {
  try {
    return objectRecordOrNull(await request.json());
  } catch {
    return null;
  }
};

export const POST = async (
  request: Request,
  context: {
    params: Promise<{ triggerKey: string }>;
  },
) => {
  const parsedParams = paramsSchema.safeParse(await context.params);

  if (!parsedParams.success) {
    return new Response(parsedParams.error.message, { status: 400 });
  }

  const triggerKeyHash = hashTriggerKey(parsedParams.data.triggerKey);
  const triggerRows = await db
    .select({
      enabled: flowTriggers.enabled,
      flowId: flowTriggers.flowId,
      id: flowTriggers.id,
      name: flowTriggers.name,
      payload: flowTriggers.payload,
      payloadSchema: flowTriggers.payloadSchema,
      type: flowTriggers.type,
    })
    .from(flowTriggers)
    .where(
      and(
        eq(flowTriggers.httpKeyHash, triggerKeyHash),
        eq(flowTriggers.type, HTTP_TRIGGER_TYPE),
        eq(flowTriggers.enabled, true),
      ),
    )
    .limit(1);

  const trigger = triggerRows[0];

  if (trigger === undefined || !trigger.enabled || trigger.type !== HTTP_TRIGGER_TYPE) {
    return new Response('Trigger not found', { status: 404 });
  }

  const requestPayload = await parseRequestPayload(request);

  try {
    const mergedPayload = mergePayload(objectRecordOrNull(trigger.payload), requestPayload);
    const validatedPayload = validatePayloadWithSchema(
      objectRecordOrNull(trigger.payloadSchema),
      mergedPayload,
    );

    const eventId = await runWorkflowFromTrigger(
      trigger.flowId,
      toWorkflowTriggerContext(trigger.flowId, {
        data: validatedPayload,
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
    return Response.json(
      {
        error: `Failed to trigger workflow: ${(error as Error).message}`,
      },
      { status: 400 },
    );
  }
};
