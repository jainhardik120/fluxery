import { useMemo, useState } from 'react';

import { Position, useNodeId } from '@xyflow/react';
import { z } from 'zod';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { RunTraceSpanStatus } from '@/lib/graphql/graphql';
import { cn } from '@/lib/utils';
import { useTRPCQuery } from '@/server/react';
import type { NodeExecutionResult } from '@/workflow/types';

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

const NodeOutputTooltipContent = ({
  outputId,
  tooltipDisplayed,
  output,
}: {
  outputId?: string;
  tooltipDisplayed?: boolean;
  output: z.ZodObject;
}) => {
  const { data: outputData } = useTRPCQuery((trpc) =>
    trpc.flowRuns.getTraceResult.queryOptions(
      { traceID: outputId ?? '' },
      {
        enabled: outputId !== undefined && tooltipDisplayed === true,
      },
    ),
  );
  const parsedData = useMemo(() => {
    if (outputData?.data === undefined || outputData.data === '') {
      return undefined;
    }
    const executionResult = JSON.parse(outputData.data as string) as NodeExecutionResult;
    if (executionResult.success === false) {
      return undefined;
    }
    const parsed = output.safeParse(executionResult.data);
    return parsed.success ? parsed.data : undefined;
  }, [output, outputData]);

  return (
    <TooltipContent>
      <pre>{JSON.stringify(parsedData, null, 2)}</pre>
    </TooltipContent>
  );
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
    runData,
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

  const nodeRunData = useMemo(() => {
    if (runData === undefined) {
      return null;
    }
    return runData?.trace?.childrenSpans.find((span) => span.name === `execute-${nodeId}`) ?? null;
  }, [runData, nodeId]);

  const nodeStatus = nodeRunData?.status ?? null;

  const borderClass = useMemo(() => {
    if (nodeStatus === null) {
      return '';
    }
    if (nodeStatus === RunTraceSpanStatus.Completed) {
      return 'border-green-500';
    }
    if (nodeStatus === RunTraceSpanStatus.Failed) {
      return 'border-red-500';
    }
    if (nodeStatus === RunTraceSpanStatus.Running) {
      return 'border-blue-500 animate-pulse';
    }
    return '';
  }, [nodeStatus]);
  const [tooltipDisplayed, setTooltipDisplayed] = useState(false);
  return (
    <TooltipProvider>
      <Tooltip open={tooltipDisplayed} onOpenChange={setTooltipDisplayed}>
        <TooltipTrigger asChild>
          <BaseNode className={cn('w-56', borderClass, borderClass !== '' ? 'border-2' : '')}>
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
        <NodeOutputTooltipContent
          output={output}
          outputId={nodeRunData?.outputID ?? undefined}
          tooltipDisplayed={tooltipDisplayed}
        />
      </Tooltip>
    </TooltipProvider>
  );
};

export default InputOutputNode;
