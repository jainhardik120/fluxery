import { type Node as XYNode, type Edge as XYEdge } from '@xyflow/react';

import type { createCaller, RouterOutput } from '@/server/routers';

import type { z } from 'zod';

export type NodeDefinition<I extends z.ZodType, O extends z.ZodType> = {
  input: I;
  output: O;
  fn: (
    input: z.infer<I>,
    trpcCaller: ReturnType<typeof createCaller>,
  ) => Promise<z.infer<O>> | z.infer<O>;
};
export type Node = XYNode;

export type Edge = XYEdge;
export type WorkflowData = {
  nodes: Node[];
  edges: Edge[];
};

export type NodeEvents = {
  [eventName: string]: {
    data: z.ZodObject;
  };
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

export type WorkflowRun = RouterOutput['flowRuns']['getRuns']['edges'][number];
export type WorkflowRunData = RouterOutput['flowRuns']['getRun'];

export enum NodeRunStatus {
  Waiting = 'Waiting',
  Completed = 'Completed',
  Failed = 'Failed',
  Retrying = 'Retrying',
  Failing = 'Failing',
  Running = 'Running',
}
