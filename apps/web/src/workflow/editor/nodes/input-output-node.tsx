import { useMemo, useState } from 'react';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@workspace/ui/components/tooltip';
import { cn } from '@workspace/ui/lib/utils';
import { Position, useNodeId } from '@xyflow/react';
import { z } from 'zod';

import { RunTraceSpanStatus } from '@/lib/graphql/graphql';
import { useTRPCQuery } from '@/server/react';
import { NodeRunStatus } from '@/workflow/types';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import { LabeledHandle } from './labeled-handle';

import { humanizeCamelCase } from '../../core/utils';
import { useFlow } from '../flow-context';

const InputOutputHandle = ({ propName, type }: { propName: string; type: 'input' | 'output' }) => {
  const readableTitle = useMemo(() => humanizeCamelCase(propName), [propName]);
  return (
    <LabeledHandle
      key={propName}
      id={propName}
      labelClassName="text-xs"
      position={type === 'input' ? Position.Left : Position.Right}
      title={readableTitle}
      type={type === 'input' ? 'target' : 'source'}
    />
  );
};

const useNodeOutput = ({
  enabled,
  outputSchema,
}: {
  enabled: boolean;
  outputSchema?: z.ZodObject;
}) => {
  const { nodeExecutionSpan, nodeCompletionEvent, nodeStatus } = useNodeStatus();
  const executionOutputId = nodeExecutionSpan?.outputID;
  const completionEventOutputId = nodeCompletionEvent?.outputID;
  const { data: executionOutput } = useTRPCQuery((trpc) =>
    trpc.flowRuns.getTraceResult.queryOptions(
      { traceID: executionOutputId ?? '' },
      {
        enabled:
          executionOutputId !== undefined &&
          executionOutputId !== null &&
          enabled &&
          nodeStatus !== NodeRunStatus.Waiting,
      },
    ),
  );
  const { data: eventOutputData } = useTRPCQuery((trpc) =>
    trpc.flowRuns.getTraceResult.queryOptions(
      { traceID: completionEventOutputId ?? '' },
      {
        enabled:
          completionEventOutputId !== undefined &&
          completionEventOutputId !== null &&
          enabled &&
          nodeStatus === NodeRunStatus.Failed,
      },
    ),
  );
  const eventOutputDataData =
    ((eventOutputData?.data ?? '{}') as string).length > 0
      ? ((eventOutputData?.data ?? '{}') as string)
      : '{}';
  const eventIdParsed = z
    .object({ ids: z.array(z.string()).optional() })
    .safeParse(JSON.parse(eventOutputDataData));
  const { data: eventData } = useTRPCQuery((trpc) =>
    trpc.flowRuns.getEventV2Payload.queryOptions(
      { eventID: eventIdParsed.data?.ids?.[0] ?? '' },
      {
        enabled:
          eventIdParsed.data?.ids !== undefined &&
          eventIdParsed.data.ids.length > 0 &&
          enabled &&
          nodeStatus === NodeRunStatus.Failed,
      },
    ),
  );
  const failureReasonRawData =
    (eventData?.raw ?? '{}').length > 0 ? (eventData?.raw ?? '{}') : '{}';
  const failureReasonParsed = z
    .object({ data: z.object({ reason: z.string().optional() }).optional() })
    .safeParse(JSON.parse(failureReasonRawData));
  const executionOutputRawData =
    ((executionOutput?.data ?? '{}') as string).length > 0
      ? ((executionOutput?.data ?? '{}') as string)
      : '{}';
  const parsedOutput = outputSchema?.safeParse(
    (JSON.parse(executionOutputRawData) as { data?: unknown }).data,
  );
  const failingErrorMessage = executionOutput?.error?.message;
  const failureErrorStack = executionOutput?.error?.stack;
  return {
    nodeStatus,
    parsedOutput: parsedOutput?.data ?? null,
    failureReason: failureReasonParsed.data?.data?.reason ?? null,
    attempts: nodeExecutionSpan?.attempts ?? null,
    failingErrorMessage: failingErrorMessage ?? null,
    failureErrorStack: failureErrorStack ?? null,
    queuedAt:
      nodeExecutionSpan?.queuedAt !== undefined && nodeExecutionSpan.queuedAt !== ''
        ? new Date(nodeExecutionSpan.queuedAt as string)
        : null,
    startedAt:
      nodeExecutionSpan?.startedAt !== undefined && nodeExecutionSpan.startedAt !== ''
        ? new Date(nodeExecutionSpan.startedAt as string)
        : null,
    endedAt:
      nodeExecutionSpan?.endedAt !== undefined && nodeExecutionSpan.endedAt !== ''
        ? new Date(nodeExecutionSpan.endedAt as string)
        : null,
  };
};

const NodeOutputTooltipContent = ({
  tooltipDisplayed,
  output,
}: {
  tooltipDisplayed?: boolean;
  output?: z.ZodObject;
}) => {
  const outputData = useNodeOutput({
    enabled: tooltipDisplayed === true,
    outputSchema: output,
  });

  const {
    nodeStatus,
    parsedOutput,
    failureReason,
    attempts,
    failingErrorMessage,
    failureErrorStack,
    queuedAt,
    startedAt,
    endedAt,
  } = outputData;

  const errorMessage = failingErrorMessage ?? failureReason;
  const showError =
    nodeStatus === NodeRunStatus.Retrying ||
    nodeStatus === NodeRunStatus.Failing ||
    nodeStatus === NodeRunStatus.Failed;

  return (
    <TooltipContent className="max-h-96 max-w-md overflow-auto">
      <div className="space-y-2 text-sm">
        <div>
          <span className="font-semibold">Status: </span>
          <span>{nodeStatus}</span>
        </div>

        {nodeStatus === NodeRunStatus.Waiting && (
          <div className="italic">No data available yet</div>
        )}

        {nodeStatus === NodeRunStatus.Running && (
          <div className="italic">Execution in progress...</div>
        )}

        {showError === true && attempts !== null && (
          <div>
            <span className="font-semibold">Attempts: </span>
            <span>{attempts}</span>
          </div>
        )}

        {showError && errorMessage !== null ? (
          <div className="space-y-1">
            <div className="font-semibold">Error:</div>
            <pre className="overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
              {errorMessage}
            </pre>
            {failureErrorStack !== null && (
              <details className="mt-1">
                <summary className="cursor-pointer text-xs">Stack trace</summary>
                <pre className="mt-1 overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
                  {failureErrorStack}
                </pre>
              </details>
            )}
          </div>
        ) : null}

        {nodeStatus === NodeRunStatus.Completed && parsedOutput !== null && (
          <div className="space-y-1">
            <div className="font-semibold">Output:</div>
            <pre className="overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
              {JSON.stringify(parsedOutput, null, 2)}
            </pre>
          </div>
        )}

        {(queuedAt !== null || startedAt !== null || endedAt !== null) && (
          <div className="mt-2 space-y-1 border-t pt-2 text-xs">
            {queuedAt !== null && (
              <div>
                <span className="font-semibold">Queued: </span>
                {queuedAt.toLocaleString()}
              </div>
            )}
            {startedAt !== null && (
              <div>
                <span className="font-semibold">Started: </span>
                {startedAt.toLocaleString()}
              </div>
            )}
            {endedAt !== null && (
              <div>
                <span className="font-semibold">Ended: </span>
                {endedAt.toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipContent>
  );
};

const useNodeStatus = () => {
  const nodeId = useNodeId();
  const { runData } = useFlow();
  const nodeExecutionSpan = useMemo(() => {
    if (runData === undefined) {
      return null;
    }
    return runData?.trace?.childrenSpans.find((span) => span.name === `execute-${nodeId}`) ?? null;
  }, [runData, nodeId]);
  const nodeCompletionEvent = useMemo(() => {
    if (runData === undefined || nodeId === null) {
      return null;
    }
    return (
      runData?.trace?.childrenSpans.find(
        (span) =>
          (span.name.startsWith(`emit-completion-`) || span.name.startsWith(`emit-failure-`)) &&
          span.name.includes(nodeId),
      ) ?? null
    );
  }, [runData, nodeId]);
  const getNodeStatus = () => {
    if (nodeCompletionEvent !== null) {
      if (nodeCompletionEvent.name.startsWith('emit-failure-')) {
        return NodeRunStatus.Failed;
      }
      return NodeRunStatus.Completed;
    }
    if (nodeExecutionSpan !== null) {
      if (nodeExecutionSpan.status === RunTraceSpanStatus.Failed) {
        return NodeRunStatus.Failing;
      }
      if (nodeExecutionSpan.status === RunTraceSpanStatus.Running) {
        if (nodeExecutionSpan.childrenSpans.length <= 1) {
          return NodeRunStatus.Running;
        }
        return NodeRunStatus.Retrying;
      }
    }
    return NodeRunStatus.Waiting;
  };
  const nodeStatus = getNodeStatus();
  return { nodeExecutionSpan, nodeCompletionEvent, nodeStatus };
};

const InputOutputNode = ({
  input,
  output,
  title,
}: {
  input: z.ZodObject;
  output: z.ZodObject;
  title: string;
}) => {
  const inputJson = useMemo(() => z.toJSONSchema(input), [input]);
  const outputJson = useMemo(() => z.toJSONSchema(output), [output]);
  const {
    flow: { nodes },
    selectedRunId,
  } = useFlow();
  const nodeId = useNodeId();
  const availabletargets = useMemo(() => {
    const allInputs = Object.entries(inputJson.properties ?? {});
    const nodeData = nodes.find((node) => node.id === nodeId);
    if (nodeData === undefined) {
      return allInputs;
    }
    if (
      nodeData.data.configuration !== null &&
      nodeData.data.configuration !== undefined &&
      typeof nodeData.data.configuration === 'object'
    ) {
      return allInputs.filter(([propName]) => {
        return !Object.keys(nodeData.data.configuration as Record<string, unknown>).includes(
          propName,
        );
      });
    }
    return allInputs;
  }, [inputJson, nodes, nodeId]);

  const { nodeStatus } = useNodeStatus();

  const borderClass = useMemo(() => {
    switch (nodeStatus) {
      case NodeRunStatus.Completed:
        return 'border-green-500';
      case NodeRunStatus.Failed:
        return 'border-red-500';
      case NodeRunStatus.Retrying:
        return 'border-yellow-500 animate-pulse';
      case NodeRunStatus.Running:
        return 'border-blue-500 animate-pulse';
      case NodeRunStatus.Failing:
        return 'border-yellow-500';
      case NodeRunStatus.Waiting:
      default:
        return 'border-gray-300';
    }
  }, [nodeStatus]);

  const [tooltipDisplayed, setTooltipDisplayed] = useState(false);
  return (
    <TooltipProvider>
      <Tooltip
        open={tooltipDisplayed}
        onOpenChange={(open) => {
          if (selectedRunId === undefined && open) {
            return;
          }
          setTooltipDisplayed(open);
        }}
      >
        <TooltipTrigger asChild>
          <BaseNode className={cn('w-56', borderClass)}>
            <BaseNodeHeader className="relative border-b">
              <BaseHandle
                className="rounded-none"
                id="trigger"
                position={Position.Left}
                type="target"
              />
              <BaseNodeHeaderTitle className="text-center">{title}</BaseNodeHeaderTitle>
            </BaseNodeHeader>
            <BaseNodeContent className="w-full px-0">
              <div className="grid grid-cols-2 gap-2 py-2">
                <div className="flex flex-col items-start justify-center gap-4">
                  {availabletargets.map(([propName]) => (
                    <InputOutputHandle key={propName} propName={propName} type="input" />
                  ))}
                </div>
                <div className="flex flex-col items-end justify-center gap-4">
                  {Object.entries(outputJson.properties ?? {}).map(([propName]) => (
                    <InputOutputHandle key={propName} propName={propName} type="output" />
                  ))}
                </div>
              </div>
            </BaseNodeContent>
          </BaseNode>
        </TooltipTrigger>
        <NodeOutputTooltipContent output={output} tooltipDisplayed={tooltipDisplayed} />
      </Tooltip>
    </TooltipProvider>
  );
};

export default InputOutputNode;
