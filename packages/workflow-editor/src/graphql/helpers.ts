/* eslint-disable @typescript-eslint/no-explicit-any */
import { type NodeRunDetails, NodeRunStatus } from '@workflow-editor/types';
import { z } from 'zod';

import {
  RunsV2OrderByField,
  GetRunsDocument,
  type GetRunsQuery,
  type GetRunsQueryVariables,
  RunTraceSpanStatus,
  type GetRunQuery,
  type GetTraceResultQuery,
  type GetTraceResultQueryVariables,
  GetTraceResultDocument,
  GetEventV2PayloadDocument,
  type GetEventV2PayloadQuery,
  type GetEventV2PayloadQueryVariables,
  type GetRunQueryVariables,
  GetRunDocument,
} from './graphql';

import type { GraphQLClient } from 'graphql-request';

const parseDateSafe = (dateString: unknown) => {
  if (
    dateString === null ||
    dateString === undefined ||
    dateString === '' ||
    typeof dateString !== 'string' ||
    isNaN(Date.parse(dateString))
  ) {
    return null;
  }
  return new Date(dateString);
};

export const getRuns = async (client: GraphQLClient, startTime: Date, workflowId: string) => {
  const variables: GetRunsQueryVariables = {
    appIDs: null,
    startTime: startTime.toISOString(),
    status: null,
    timeField: RunsV2OrderByField.QueuedAt,
    functionRunCursor: null,
    celQuery: `event.data.workflowId == "${workflowId}"`,
    preview: false,
  };

  const result = await client.request<GetRunsQuery, GetRunsQueryVariables>(
    GetRunsDocument,
    variables,
  );

  return result.runs.edges
    .map((edge) => {
      if (edge.node.id === undefined) {
        return undefined;
      }
      return {
        id: edge.node.id as string,
        status: edge.node.status,
        queuedAt: parseDateSafe(edge.node.queuedAt),
        startedAt: parseDateSafe(edge.node.startedAt),
        endedAt: parseDateSafe(edge.node.endedAt),
      };
    })
    .filter((run): run is NonNullable<typeof run> => run !== undefined);
};

type RunTraceSpan = {
  __typename?: 'RunTraceSpan';
  name: string;
  status: RunTraceSpanStatus;
  attempts?: number | null;
  queuedAt: any;
  startedAt?: any;
  endedAt?: any;
  outputID?: string | null;
  childrenSpans: Array<{
    __typename?: 'RunTraceSpan';
    name: string;
    status: RunTraceSpanStatus;
    attempts?: number | null;
    queuedAt: any;
    startedAt?: any;
    endedAt?: any;
    outputID?: string | null;
  }>;
};

export const getNodeRunStatus = (
  runData: GetRunQuery['run'],
  nodeId: string,
):
  | {
      nodeExecutionSpan: RunTraceSpan;
      nodeCompletionEvent: RunTraceSpan;
      nodeStatus: NodeRunStatus.Completed;
    }
  | {
      nodeExecutionSpan: RunTraceSpan | null;
      nodeCompletionEvent: RunTraceSpan;
      nodeStatus: NodeRunStatus.Failed;
    }
  | {
      nodeExecutionSpan: RunTraceSpan;
      nodeCompletionEvent: null;
      nodeStatus: NodeRunStatus.Failing | NodeRunStatus.Running | NodeRunStatus.Retrying;
    }
  | {
      nodeExecutionSpan: null;
      nodeCompletionEvent: null;
      nodeStatus: NodeRunStatus.Waiting;
    } => {
  const nodeExecutionSpan = (() => {
    if (runData === undefined) {
      return null;
    }
    return runData?.trace?.childrenSpans.find((span) => span.name === `execute-${nodeId}`) ?? null;
  })();
  const nodeCompletionEvent = (() => {
    if (runData === undefined) {
      return null;
    }
    return (
      runData?.trace?.childrenSpans.find(
        (span) =>
          (span.name.startsWith(`emit-completion-`) || span.name.startsWith(`emit-failure-`)) &&
          span.name.includes(nodeId),
      ) ?? null
    );
  })();
  if (nodeCompletionEvent !== null) {
    if (nodeCompletionEvent.name.startsWith('emit-failure-') || nodeExecutionSpan === null) {
      return {
        nodeStatus: NodeRunStatus.Failed,
        nodeExecutionSpan,
        nodeCompletionEvent,
      };
    }
    return {
      nodeStatus: NodeRunStatus.Completed,
      nodeExecutionSpan,
      nodeCompletionEvent,
    };
  }
  if (nodeExecutionSpan !== null) {
    if (nodeExecutionSpan.status === RunTraceSpanStatus.Failed) {
      return {
        nodeStatus: NodeRunStatus.Failing,
        nodeExecutionSpan,
        nodeCompletionEvent: null,
      };
    }
    if (nodeExecutionSpan.status === RunTraceSpanStatus.Running) {
      if (nodeExecutionSpan.childrenSpans.length <= 1) {
        return {
          nodeStatus: NodeRunStatus.Running,
          nodeExecutionSpan,
          nodeCompletionEvent: null,
        };
      }
      return {
        nodeStatus: NodeRunStatus.Retrying,
        nodeExecutionSpan,
        nodeCompletionEvent: null,
      };
    }
  }
  return {
    nodeStatus: NodeRunStatus.Waiting,
    nodeExecutionSpan: null,
    nodeCompletionEvent: null,
  };
};

export const getTraceResult = async (client: GraphQLClient, traceId: string) => {
  const variables: GetTraceResultQueryVariables = {
    traceID: traceId,
  };

  const result = await client.request<GetTraceResultQuery, GetTraceResultQueryVariables>(
    GetTraceResultDocument,
    variables,
  );

  return result.runTraceSpanOutputByID;
};

export const getEventV2Payload = async (client: GraphQLClient, eventId: string) => {
  const variables = {
    eventID: eventId,
  };

  const result = await client.request<GetEventV2PayloadQuery, GetEventV2PayloadQueryVariables>(
    GetEventV2PayloadDocument,
    variables,
  );

  return result.eventV2;
};

export const getNodeOutputFromRunData = async (
  client: GraphQLClient,
  runData: GetRunQuery['run'],
  nodeId: string,
): Promise<NodeRunDetails> => {
  const { nodeExecutionSpan, nodeCompletionEvent, nodeStatus } = getNodeRunStatus(runData, nodeId);
  if (nodeStatus === NodeRunStatus.Waiting) {
    return {
      nodeStatus,
    };
  }
  const executionOutputId = nodeExecutionSpan?.outputID;
  const completionEventOutputId = nodeCompletionEvent?.outputID;
  const queuedAt = parseDateSafe(nodeExecutionSpan?.queuedAt);
  const startedAt = parseDateSafe(nodeExecutionSpan?.startedAt);
  const endedAt = parseDateSafe(nodeExecutionSpan?.endedAt);
  if (nodeStatus === NodeRunStatus.Failed) {
    const failEventOutputTraceData = await getTraceResult(client, completionEventOutputId ?? '');
    const eventOutputDataData =
      ((failEventOutputTraceData.data ?? '{}') as string).length > 0
        ? ((failEventOutputTraceData.data ?? '{}') as string)
        : '{}';
    const failEventIdParsed = z
      .object({ ids: z.array(z.string()).optional() })
      .safeParse(JSON.parse(eventOutputDataData));
    const failEventData = await getEventV2Payload(client, failEventIdParsed.data?.ids?.[0] ?? '');
    const failureReasonRawData = failEventData.raw.length > 0 ? failEventData.raw : '{}';
    const failureReasonParsed = z
      .object({ data: z.object({ reason: z.string().optional() }).optional() })
      .safeParse(JSON.parse(failureReasonRawData));
    return {
      nodeStatus,
      failureReason: failureReasonParsed.data?.data?.reason,
      queuedAt,
      startedAt,
      endedAt,
      attempts: nodeExecutionSpan?.attempts ?? null,
    };
  }
  const executionOutput = await getTraceResult(client, executionOutputId ?? '');
  if (nodeStatus === NodeRunStatus.Failing || nodeStatus === NodeRunStatus.Retrying) {
    const failingErrorMessage = executionOutput.error?.message;
    const failureErrorStack = executionOutput.error?.stack;
    return {
      nodeStatus,
      failingErrorMessage: failingErrorMessage ?? null,
      failureErrorStack: failureErrorStack ?? null,
      queuedAt,
      startedAt,
      endedAt,
      attempts: nodeExecutionSpan.attempts ?? null,
    };
  }
  const executionOutputRawData =
    ((executionOutput.data ?? '{}') as string).length > 0
      ? ((executionOutput.data ?? '{}') as string)
      : '{}';
  const parsedOutput = (JSON.parse(executionOutputRawData) as { data?: unknown }).data;
  return {
    nodeStatus,
    queuedAt,
    startedAt,
    endedAt,
    attempts: nodeExecutionSpan.attempts ?? null,
    output: parsedOutput,
  };
};

export const getRunData = async (client: GraphQLClient, runId: string) => {
  const variables: GetRunQueryVariables = {
    runID: runId,
    preview: true,
  };
  const result = await client.request<GetRunQuery, GetRunQueryVariables>(GetRunDocument, variables);
  return result.run;
};
