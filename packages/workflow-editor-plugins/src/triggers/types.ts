import { z } from 'zod';

import type { JsonSerializable } from '@fluxery/core';

const workflowTriggerTypeSchema = z.enum(['cron', 'manual', 'http', 'event']);

const _workflowTriggerContextSchema = z.object({
  data: z.record(z.string(), z.unknown()).nullable(),
  eventName: z.string().nullable().optional(),
  id: z.string(),
  name: z.string().optional(),
  type: workflowTriggerTypeSchema,
});

export type SerializableObjectRecord = Record<string, unknown> & JsonSerializable;

export type WorkflowTriggerContext = Omit<z.infer<typeof _workflowTriggerContextSchema>, 'data'> & {
  data: SerializableObjectRecord | null;
};

export type WorkflowTriggerNodeContext = {
  trigger: WorkflowTriggerContext;
};
