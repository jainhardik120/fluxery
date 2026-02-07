import { type Node as XYNode, type Edge as XYEdge } from '@xyflow/react';

import type { GetRunQuery } from './graphql/graphql';
import type { getRuns } from './graphql/helpers';
import type { z } from 'zod';

export type ExecutionContext = {
  workflowId: string;
  runId: string;
  eventId: string;
};

export type NodeDefinition<
  I extends z.ZodType,
  O extends z.ZodType,
  Context extends ExecutionContext,
> = {
  input: I;
  output: O;
  fn: (input: z.infer<I>, context: Context) => Promise<z.infer<O>> | z.infer<O>;
};

export type Node = XYNode;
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

export type NodeExecutionResult =
  | {
      nodeId: string;
      success: true;
      data: unknown;
    }
  | {
      nodeId: string;
      success: false;
      error: string;
    };

export type WorkflowRun = Awaited<ReturnType<typeof getRuns>>[number];
export type WorkflowRunData = GetRunQuery['run'];

export enum NodeRunStatus {
  Waiting = 'Waiting',
  Completed = 'Completed',
  Failed = 'Failed',
  Retrying = 'Retrying',
  Failing = 'Failing',
  Running = 'Running',
}

export type NodeSchema = {
  input: z.ZodObject;
  output: z.ZodObject;
  category: string;
  description: string;
};

export type NodeSchemas = Record<string, NodeSchema>;

export type SpecialFields = Record<
  string,
  {
    type: 'options';
    options: (() => { data: Record<string, string> | undefined }) | Record<string, string>;
  }
>;

export type NodeFunctions<S extends NodeSchemas, Context extends ExecutionContext> = {
  [K in keyof S]: (
    input: z.infer<S[K]['input']>,
    context: Context,
  ) => z.infer<S[K]['output']> | Promise<z.infer<S[K]['output']>>;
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
