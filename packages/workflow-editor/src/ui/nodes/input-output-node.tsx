import { Suspense, useEffect, useMemo, useState } from 'react';

import { humanizeCamelCase } from '@workflow-editor/core/utils/index';
import { getNodeRunStatus } from '@workflow-editor/graphql/helpers';
import { type NodeRunDetails, NodeRunStatus } from '@workflow-editor/types';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@workspace/ui/components/tooltip';
import { cn } from '@workspace/ui/lib/utils';
import { Position, useNodeId } from '@xyflow/react';
import { z } from 'zod';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import { LabeledHandle } from './labeled-handle';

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

const NodeOutputTooltipContent = ({ tooltipDisplayed }: { tooltipDisplayed?: boolean }) => {
  const { getNodeRunDetails, selectedRunId } = useFlow();
  const nodeId = useNodeId();
  const [outputData, setOutputData] = useState<NodeRunDetails | null>(null);

  useEffect(() => {
    if (tooltipDisplayed === true) {
      void getNodeRunDetails(selectedRunId ?? '', nodeId ?? '')
        .then((details) => {
          setOutputData(details);
          return true;
        })
        .catch(() => {
          setOutputData(null);
        });
    }
  }, [selectedRunId, nodeId, getNodeRunDetails, tooltipDisplayed]);

  const {
    nodeStatus,
    output: parsedOutput,
    failureReason,
    attempts,
    failingErrorMessage,
    failureErrorStack,
    queuedAt,
    startedAt,
    endedAt,
  } = outputData ?? {};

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

        {showError && errorMessage !== undefined ? (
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
            {queuedAt !== null && queuedAt !== undefined && (
              <div>
                <span className="font-semibold">Queued: </span>
                {queuedAt.toLocaleString()}
              </div>
            )}
            {startedAt !== null && startedAt !== undefined && (
              <div>
                <span className="font-semibold">Started: </span>
                {startedAt.toLocaleString()}
              </div>
            )}
            {endedAt !== null && endedAt !== undefined && (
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
  if (nodeId === null || runData === undefined) {
    return {
      nodeExecutionSpan: null,
      nodeCompletionEvent: null,
      nodeStatus: NodeRunStatus.Waiting,
    };
  }
  return getNodeRunStatus(runData, nodeId);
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
        <Suspense fallback={<TooltipContent>Loading...</TooltipContent>}>
          <NodeOutputTooltipContent tooltipDisplayed={tooltipDisplayed} />
        </Suspense>
      </Tooltip>
    </TooltipProvider>
  );
};

export default InputOutputNode;
