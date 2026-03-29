import { type Node as XYNode, type Edge as XYEdge } from '@xyflow/react';

import type { z } from 'zod';

/** A JSON-compatible primitive value. */
export type JsonPrimitive = string | number | boolean | null;

/** A recursively JSON-compatible value (primitive, object, or array). */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** A JSON-compatible key-value record. */
export type JsonObject = {
  [key: string]: JsonValue | undefined;
};

/** A workflow graph node extending React Flow's node type with an optional configuration payload. */
export type Node = XYNode<{
  configuration?: Record<string, unknown> | null;
  [key: string]: unknown;
}>;

/** A workflow graph edge (alias for React Flow's edge type). */
export type Edge = XYEdge<{
  [key: string]: unknown;
}>;

/** Serializable snapshot of a workflow graph — the nodes and edges that make up the graph. */
export type WorkflowData = {
  nodes: Node[];
  edges: Edge[];
};

/** Describes a data dependency between two nodes via an edge. */
export type DependencyInfo = {
  /** The ID of the upstream node providing data. */
  sourceNodeId: string;
  /** The output handle on the source node. */
  sourceHandle: string;
  /** The input handle on the target node receiving data. */
  targetHandle: string;
  /** Optional conditional configuration for trigger edges. */
  conditional?: unknown;
};

/** Discriminated union representing the result of executing a single node. */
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

/** Summary of a workflow run including its lifecycle timestamps. */
export type WorkflowRun = {
  id: string;
  status: string;
  queuedAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
};

/** Detailed tracing data for a workflow run, including per-node span information. */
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

/** Enum-like object of possible run statuses for a single node within a workflow execution. */
export const NodeRunStatus = {
  Waiting: 'waiting',
  Completed: 'completed',
  Failed: 'failed',
  Retrying: 'retrying',
  Failing: 'failing',
  Running: 'running',
} as const;
/** The string literal union of all possible node run statuses. */
export type NodeRunStatus = (typeof NodeRunStatus)[keyof typeof NodeRunStatus];

/** Definition of a node event (side-channel output) with a description and Zod data schema. */
export type NodeEvent = {
  description: string;
  data: z.ZodObject;
};

/** Describes a handler-defined configuration field rendered in the sidebar. */
export type NodeConfigurationField = {
  /** Unique key used to store the field value in the node's configuration. */
  key: string;
  /** Human-readable label displayed in the UI. */
  label: string;
  /** Optional description shown below the field label. */
  description?: string;
  /** Optional special field key referencing a `FluxerySpecialFieldConfig`. */
  field?: string;
  /** Optional additional configuration passed to the special field renderer. */
  fieldConfig?: Record<string, unknown>;
};

/**
 * Defines a node type's schema: its input/output Zod schemas, metadata, events, and configuration fields.
 *
 * @typeParam I - Zod schema type for inputs.
 * @typeParam O - Zod schema type for outputs.
 */
export type NodeSchema<I extends z.ZodObject = z.ZodObject, O extends z.ZodObject = z.ZodObject> = {
  /** Zod schema describing the node's input properties. */
  input: I;
  /** Zod schema describing the node's output properties. */
  output: O;
  /** Category used for grouping in the sidebar. */
  category: string;
  /** Human-readable description of the node type. */
  description: string;
  /** Optional map of event names to event definitions (side-channel outputs). */
  events?: Record<string, NodeEvent>;
  /** Optional handler-defined configuration fields rendered in the sidebar. */
  configurationFields?: NodeConfigurationField[];
};

/** Registry of node schemas keyed by node type name. */
export type NodeSchemas = Record<string, NodeSchema>;

/** Maps event names to their emitter keys. Resolves to `Record<string, never>` when no events are defined. */
export type NodeEventEmitters<E extends Record<string, NodeEvent> | undefined> =
  E extends Record<string, NodeEvent> ? { [EventName in keyof E]: string } : Record<string, never>;

/** Logger interface passed to node functions during workflow execution. */
export interface WorkflowLogger {
  info: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
  error?: (...args: unknown[]) => void;
  debug?: (...args: unknown[]) => void;
}

/**
 * The execution function for a single node type. Receives parsed input and returns typed output.
 *
 * @typeParam S - The full node schemas registry.
 * @typeParam K - The specific node type key.
 * @typeParam Context - Application-specific execution context.
 */
export type NodeFunction<S extends NodeSchemas, K extends keyof S, Context extends object> = (
  input: z.output<S[K]['input']>,
  context: Context,
  events: NodeEventEmitters<S[K]['events']>,
  logger: WorkflowLogger,
  node: Node,
) => z.output<S[K]['output']> | Promise<z.output<S[K]['output']>>;

/** A complete map of node type keys to their execution functions. */
export type NodeFunctions<S extends NodeSchemas, Context extends object> = {
  [K in keyof S]: NodeFunction<S, K, Context>;
};

/** Detailed information about a single node's execution within a workflow run. */
export type NodeRunDetails = {
  /** Current status of the node execution. */
  nodeStatus: NodeRunStatus;
  /** Error message if the node ultimately failed. */
  failureReason?: string | undefined;
  /** When the node execution was queued. */
  queuedAt?: Date | null;
  /** When the node began executing. */
  startedAt?: Date | null;
  /** When the node finished executing. */
  endedAt?: Date | null;
  /** Number of execution attempts (for retrying nodes). */
  attempts?: number | null;
  /** Error message from a retrying/failing state (before final failure). */
  failingErrorMessage?: string | null;
  /** Stack trace of the failing error. */
  failureErrorStack?: string | null;
  /** The node's output data if execution succeeded. */
  output?: unknown;
};

/** Handle ID used for trigger (execution order) connections. */
export const TriggerHandle = 'trigger';
/** Handle ID for the boolean "execution success" output on every node. */
export const ExecutionSuccessHandle = '__executionSuccess__';
/** Edge type used for conditional routing based on output values. */
export const ConditionalEdgeType = 'conditionalEdge';

/** Client-side configuration for connecting to a plugin's API endpoint. */
export type PluginClientConfig = {
  /** The TRPC endpoint path (e.g. `'/trpc'`). */
  endpoint: string;
  /** The base URL of the API server. */
  baseUrl: string;
};
