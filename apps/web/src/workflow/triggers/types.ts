import { z } from 'zod';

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
  eventName: z.string().nullable(),
  id: z.string(),
  name: z.string(),
  type: workflowTriggerTypeSchema,
});

export type WorkflowTriggerContext = z.infer<typeof workflowTriggerContextSchema>;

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
    data: triggerInput.data ?? null,
    eventName: triggerInput.eventName ?? null,
    id: triggerInput.id ?? `${triggerInput.type}:${workflowId}`,
    name: triggerInput.name ?? `${triggerInput.type} trigger`,
    type: triggerInput.type,
  };
};
