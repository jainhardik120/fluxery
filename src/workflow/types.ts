import { type Node as XYNode, type Edge as XYEdge } from '@xyflow/react';
import { z } from 'zod';

import type { createCaller, RouterOutput } from '@/server/routers';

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
      startedAt: number;
      finishedAt: number;
    }
  | {
      nodeId: string;
      success: false;
      error: string;
      startedAt: number;
      finishedAt: number;
    };

export const workflowNodeSchema = z.object({
  type: z.string(),
  // configuration: z.record(z.string(), z.string()),
});

export const workflowEdgeSchema = z.object({
  sourceNodeIndex: z.number(),
  sourceHandle: z.string(),
  targetNodeIndex: z.number(),
  targetHandle: z.string(),
  isConditional: z.boolean().optional(),
});

export const workflowOutputSchema = z.object({
  nodes: z.array(workflowNodeSchema),
  edges: z.array(workflowEdgeSchema),
  explanation: z.string(),
});

export type GeneratedWorkflow = z.infer<typeof workflowOutputSchema>;

export type WorkflowRun = RouterOutput['flowRuns']['getRuns']['edges'][number];
