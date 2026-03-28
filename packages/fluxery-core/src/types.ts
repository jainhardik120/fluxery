import { type Node as XYNode, type Edge as XYEdge } from '@xyflow/react';

import type { z } from 'zod';

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = {
  [key: string]: JsonValue | undefined;
};

export type Node = XYNode<{
  configuration?: Record<string, unknown> | null;
}>;
export type Edge = XYEdge;
export type WorkflowData = {
  nodes: Node[];
  edges: Edge[];
};

export type DependencyInfo = {
  sourceNodeId: string;
  sourceHandle: string;
  targetHandle: string;
  conditional?: unknown;
};

export type ExecutionResult =
  | {
      id: string;
      success: true;
      data: unknown;
    }
  | {
      id: string;
      success: false;
      error: string;
    };

export type WorkflowRun = {
  id: string;
  status: string;
  queuedAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
};

export type WorkflowRunData = {
  status?: string;
  trace?: {
    childrenSpans: Array<{
      name: string;
      status?: string | null;
      queuedAt?: Date | string | null;
      startedAt?: Date | string | null;
      endedAt?: Date | string | null;
      outputID?: string | null;
      attempts?: number | null;
      childrenSpans: Array<{
        outputID?: string | null;
        queuedAt?: Date | string | null;
      }>;
    }>;
  } | null;
};

export const NodeRunStatus = {
  Waiting: 'waiting',
  Completed: 'completed',
  Failed: 'failed',
  Retrying: 'retrying',
  Failing: 'failing',
  Running: 'running',
} as const;
export type NodeRunStatus = (typeof NodeRunStatus)[keyof typeof NodeRunStatus];

export type NodeEvent = {
  description: string;
  data: z.ZodObject;
};

export type NodeConfigurationField = {
  key: string;
  label: string;
  description?: string;
  field?: string;
  fieldConfig?: Record<string, unknown>;
};

export type NodeSchema<I extends z.ZodObject = z.ZodObject, O extends z.ZodObject = z.ZodObject> = {
  input: I;
  output: O;
  category: string;
  description: string;
  events?: Record<string, NodeEvent>;
  configurationFields?: NodeConfigurationField[];
};

export type NodeSchemas = Record<string, NodeSchema>;

export type NodeEventEmitters<E extends Record<string, NodeEvent> | undefined> =
  E extends Record<string, NodeEvent> ? { [EventName in keyof E]: string } : Record<string, never>;

export interface WorkflowLogger {
  info: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
  debug?: (...args: unknown[]) => void;
}

export type SerializableObjectRecord = JsonObject;

export type NodeFunction<S extends NodeSchemas, K extends keyof S, Context extends object> = (
  input: z.output<S[K]['input']>,
  context: Context,
  events: NodeEventEmitters<S[K]['events']>,
  logger: WorkflowLogger,
  node: Node,
) => z.output<S[K]['output']> | Promise<z.output<S[K]['output']>>;

export type NodeFunctions<S extends NodeSchemas, Context extends object> = {
  [K in keyof S]: NodeFunction<S, K, Context>;
};

export type NodeRunDetails = {
  nodeStatus: NodeRunStatus;
  failureReason?: string | undefined;
  queuedAt?: Date | null;
  startedAt?: Date | null;
  endedAt?: Date | null;
  attempts?: number | null;
  failingErrorMessage?: string | null;
  failureErrorStack?: string | null;
  output?: unknown;
};

export const TriggerHandle = 'trigger';
export const ExecutionSuccessHandle = '__executionSuccess__';
export const ConditionalEdgeType = 'conditionalEdge';

export type PluginClientConfig = {
  endpoint: string;
  baseUrl: string;
};
