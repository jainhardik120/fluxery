import { z } from 'zod';

import type { JsonSerializable, TriggerId, WorkflowId } from '@fluxery/core';

export const workflowTriggerTypeSchema = z.enum(['cron', 'manual', 'http', 'event']);

export type WorkflowTriggerType = z.infer<typeof workflowTriggerTypeSchema>;

export const workflowTriggerInvocationInputSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  eventName: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  type: workflowTriggerTypeSchema,
});

export type WorkflowTriggerInvocationInput = z.infer<typeof workflowTriggerInvocationInputSchema>;

export const workflowTriggerContextSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable(),
  eventName: z.string().nullable().optional(),
  id: z.string(),
  name: z.string().optional(),
  type: workflowTriggerTypeSchema,
});

export type SerializableObjectRecord = Record<string, unknown> & JsonSerializable;

export type WorkflowTriggerContext = Omit<z.infer<typeof workflowTriggerContextSchema>, 'data'> & {
  data: SerializableObjectRecord | null;
};

export type WorkflowTriggerNodeContext = {
  trigger: WorkflowTriggerContext;
};

export type WorkflowTriggerRecord = {
  cronExpression: string | null;
  enabled: boolean;
  eventFilter: Record<string, unknown> | null;
  eventName: string | null;
  flowId: WorkflowId;
  httpKeyHash: string | null;
  id: TriggerId;
  name: string;
  payload: Record<string, unknown> | null;
  payloadSchema: Record<string, unknown> | null;
  type: WorkflowTriggerType;
  updatedAt: Date;
};

export type HttpWorkflowTriggerLookup = {
  flowId: WorkflowId;
  id: string;
  name: string;
  payload: Record<string, unknown> | null;
  payloadSchema: Record<string, unknown> | null;
};

export type EventWorkflowTriggerLookup = {
  eventFilter: Record<string, unknown> | null;
  flowId: WorkflowId;
  id: string;
  name: string;
  payload: Record<string, unknown> | null;
  payloadSchema: Record<string, unknown> | null;
};

const MANUAL_TRIGGER_ID_PREFIX = 'manual:';
const MANUAL_TRIGGER_NAME = 'Manual Trigger';

export const toWorkflowTriggerContext = (
  workflowId: string,
  triggerInput?: WorkflowTriggerInvocationInput,
): WorkflowTriggerContext => {
  if (triggerInput === undefined) {
    return {
      data: null,
      eventName: null,
      id: `${MANUAL_TRIGGER_ID_PREFIX}${workflowId}`,
      name: MANUAL_TRIGGER_NAME,
      type: 'manual',
    };
  }

  return {
    data: (triggerInput.data ?? null) as SerializableObjectRecord | null,
    eventName: triggerInput.eventName ?? null,
    id: triggerInput.id ?? `${triggerInput.type}:${workflowId}`,
    name: triggerInput.name ?? `${triggerInput.type} trigger`,
    type: triggerInput.type,
  };
};
