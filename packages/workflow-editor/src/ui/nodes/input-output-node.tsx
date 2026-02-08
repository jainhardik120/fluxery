import { useMemo, useState } from 'react';

import { humanizeCamelCase } from '@workflow-editor/core/utils/index';
import { getNodeRunStatus } from '@workflow-editor/graphql/helpers';
import { type NodeEvent, NodeRunStatus, type NodeSchema } from '@workflow-editor/types';
import { Tooltip, TooltipProvider, TooltipTrigger } from '@workspace/ui/components/tooltip';
import { cn } from '@workspace/ui/lib/utils';
import { Position, useNodeId } from '@xyflow/react';
import { z } from 'zod';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import { LabeledHandle } from './labeled-handle';
import NodeOutputTooltipContent from './node-output-tooltip-content';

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

const EventOutputHandle = ({ propName, eventName }: { propName: string; eventName: string }) => {
  const readableTitle = useMemo(() => humanizeCamelCase(propName), [propName]);
  return (
    <LabeledHandle
      key={propName}
      id={`${eventName}###${propName}`}
      labelClassName="text-xs"
      position={Position.Right}
      title={readableTitle}
      type="source"
    />
  );
};

const NodeEventRenderer = ({
  eventName,
  eventSchema,
}: {
  eventName: string;
  eventSchema: NodeEvent;
}) => {
  const readableEventName = useMemo(() => humanizeCamelCase(eventName), [eventName]);
  const outputJson = useMemo(() => z.toJSONSchema(eventSchema.data), [eventSchema]);
  return (
    <div key={eventName} className="flex flex-col gap-4 border-t py-2">
      <p className="text-center text-sm font-semibold">{readableEventName}</p>
      <div className="flex flex-col items-end justify-center gap-4">
        {Object.entries(outputJson.properties ?? {}).map(([propName]) => (
          <EventOutputHandle key={propName} eventName={eventName} propName={propName} />
        ))}
      </div>
    </div>
  );
};

const InputOutputNode = ({
  nodeSchema: { input, output, events },
  title,
}: {
  nodeSchema: NodeSchema;
  title: string;
}) => {
  const inputJson = useMemo(() => z.toJSONSchema(input), [input]);
  const outputJson = useMemo(() => z.toJSONSchema(output), [output]);
  const {
    flow: { nodes },
    selectedRunId,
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

  const { nodeStatus } = useMemo(() => {
    if (nodeId === null || runData === undefined) {
      return {
        nodeExecutionSpan: null,
        nodeCompletionEvent: null,
        nodeStatus: NodeRunStatus.Waiting,
      };
    }
    return getNodeRunStatus(runData, nodeId);
  }, [nodeId, runData]);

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
            <BaseNodeContent className="w-full px-0 py-2">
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
              {events !== undefined && Object.keys(events).length > 0
                ? Object.entries(events).map(([eventName, eventSchema]) => (
                    <NodeEventRenderer
                      key={eventName}
                      eventName={eventName}
                      eventSchema={eventSchema}
                    />
                  ))
                : null}
            </BaseNodeContent>
          </BaseNode>
        </TooltipTrigger>
        <NodeOutputTooltipContent tooltipDisplayed={tooltipDisplayed} />
      </Tooltip>
    </TooltipProvider>
  );
};

export default InputOutputNode;
