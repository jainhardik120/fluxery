import { createHash } from 'crypto';

import { z } from 'zod';

import { workflowTriggerTypeSchema, type WorkflowTriggerType } from './types';

interface WorkflowChartInput {
  edges: unknown[];
  nodes: unknown[];
}

type FlowTriggerInsert = {
  cronExpression: string | null;
  enabled: boolean;
  eventFilter: Record<string, unknown> | null;
  eventName: string | null;
  flowId: string;
  httpKeyHash: string | null;
  id: string;
  name: string;
  payload: Record<string, unknown> | null;
  payloadSchema: Record<string, unknown> | null;
  type: WorkflowTriggerType;
  updatedAt: Date;
};

type TriggerExtractionError = {
  message: string;
  nodeId: string;
};

const triggerNodeSchema = z
  .object({
    data: z
      .object({
        configuration: z.record(z.string(), z.unknown()).nullish(),
      })
      .passthrough()
      .optional(),
    id: z.string().min(1),
    type: z.string().optional(),
  })
  .passthrough();

const EMPTY_STRING = '';
const SHA256_DIGEST = 'sha256';

const triggerTypeByNodeType: Record<string, WorkflowTriggerType> = {
  'cron-trigger': 'cron',
  'event-trigger': 'event',
  'http-trigger': 'http',
  'manual-trigger': 'manual',
  'trigger-cron': 'cron',
  'trigger-event': 'event',
  'trigger-http': 'http',
  'trigger-manual': 'manual',
  'trigger.cron': 'cron',
  'trigger.event': 'event',
  'trigger.http': 'http',
  'trigger.manual': 'manual',
};

const toObjectRecord = (value: unknown): Record<string, unknown> | null => {
  if (value === undefined || value === null || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  return value as Record<string, unknown>;
};

const toNonEmptyString = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  return trimmed;
};

const resolveTriggerType = (
  nodeType: string | undefined,
  configuration: Record<string, unknown>,
): WorkflowTriggerType | null => {
  const configuredType = workflowTriggerTypeSchema.safeParse(configuration['triggerType']);
  if (configuredType.success) {
    return configuredType.data;
  }

  if (nodeType === undefined) {
    return null;
  }

  return triggerTypeByNodeType[nodeType.toLowerCase()] ?? null;
};

const toTriggerId = (flowId: string, nodeId: string): string => {
  return `${flowId}:${nodeId}`;
};

const defaultTriggerName = (type: WorkflowTriggerType): string => {
  return `${type} trigger`;
};

const resolveHttpKeyHash = (configuration: Record<string, unknown>): string | null => {
  const key =
    toNonEmptyString(configuration['httpKey']) ??
    toNonEmptyString(configuration['webhookKey']) ??
    toNonEmptyString(configuration['key']);

  if (key === null) {
    return null;
  }

  return createHash(SHA256_DIGEST).update(key).digest('hex');
};

export const extractFlowTriggersFromWorkflow = (
  flowId: string,
  workflowData: WorkflowChartInput,
): {
  errors: TriggerExtractionError[];
  triggers: FlowTriggerInsert[];
} => {
  const errors: TriggerExtractionError[] = [];
  const triggers: FlowTriggerInsert[] = [];

  for (const node of workflowData.nodes) {
    const parsedNode = triggerNodeSchema.safeParse(node);
    if (!parsedNode.success) {
      continue;
    }

    const parsedNodeData = parsedNode.data;
    const configuration = parsedNodeData.data?.configuration ?? {};
    const triggerType = resolveTriggerType(parsedNodeData.type, configuration);

    if (triggerType === null) {
      continue;
    }

    const triggerName =
      toNonEmptyString(configuration['name']) ??
      toNonEmptyString(configuration['triggerName']) ??
      defaultTriggerName(triggerType);

    const payload =
      toObjectRecord(configuration['payload']) ??
      toObjectRecord(configuration['data']) ??
      toObjectRecord(configuration['triggerData']);

    const payloadSchema =
      toObjectRecord(configuration['payloadSchema']) ?? toObjectRecord(configuration['dataSchema']);

    const baseTrigger: FlowTriggerInsert = {
      cronExpression: null,
      enabled: configuration['enabled'] !== false,
      eventFilter: null,
      eventName: null,
      flowId,
      httpKeyHash: null,
      id: toTriggerId(flowId, parsedNodeData.id),
      name: triggerName,
      payload,
      payloadSchema,
      type: triggerType,
      updatedAt: new Date(),
    };

    if (triggerType === 'cron') {
      const cronExpression =
        toNonEmptyString(configuration['cronExpression']) ??
        toNonEmptyString(configuration['cron']) ??
        toNonEmptyString(configuration['schedule']);

      if (cronExpression === null) {
        errors.push({
          message: 'Cron trigger node requires cronExpression (or cron/schedule) in configuration',
          nodeId: parsedNodeData.id,
        });
        continue;
      }

      triggers.push({
        ...baseTrigger,
        cronExpression,
      });
      continue;
    }

    if (triggerType === 'event') {
      const eventName =
        toNonEmptyString(configuration['eventName']) ?? toNonEmptyString(configuration['event']);

      if (eventName === null) {
        errors.push({
          message: 'Event trigger node requires eventName (or event) in configuration',
          nodeId: parsedNodeData.id,
        });
        continue;
      }

      triggers.push({
        ...baseTrigger,
        eventFilter:
          toObjectRecord(configuration['eventFilter']) ?? toObjectRecord(configuration['filter']),
        eventName,
      });
      continue;
    }

    if (triggerType === 'http') {
      const httpKeyHash = resolveHttpKeyHash(configuration);

      if (httpKeyHash === null) {
        errors.push({
          message:
            'HTTP trigger node requires key/httpKey/webhookKey in configuration (raw key is hashed before persistence)',
          nodeId: parsedNodeData.id,
        });
        continue;
      }

      triggers.push({
        ...baseTrigger,
        httpKeyHash,
      });
      continue;
    }

    triggers.push(baseTrigger);
  }

  return {
    errors,
    triggers,
  };
};

export const formatTriggerExtractionErrors = (errors: TriggerExtractionError[]): string => {
  if (errors.length === 0) {
    return EMPTY_STRING;
  }

  return errors.map((error) => `[${error.nodeId}] ${error.message}`).join('; ');
};
