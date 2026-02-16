import { useEffect, useMemo, useState } from 'react';

import { Tooltip, TooltipProvider, TooltipTrigger } from '@hardik-jain/ui/components/tooltip';
import { cn } from '@hardik-jain/ui/lib/utils';
import { Position, useNodeId, useUpdateNodeInternals } from '@xyflow/react';
import { z } from 'zod';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import { LabeledHandle } from './labeled-handle';
import NodeOutputTooltipContent from './node-output-tooltip-content';
import { getTypeString } from './node-schema-utils';

import { toObjectSchema, type ResolvedNodeEventSchema } from '../../core/runtime';
import { createDisplayName } from '../../core/utils';
import { getNodeRunStatus } from '../../inngest-graphql/helpers';
import { type NodeEvent, NodeRunStatus, type NodeSchema } from '../../types';
import { useFlow } from '../flow-context';
import { useNodeSchemaData } from '../sidebar/use-node-schema';

type JSONSchema = z.core.JSONSchema.JSONSchema;

const getInputTooltipContent = (
  propSchema: JSONSchema | undefined,
  configuredValue: unknown,
  isConfigured: boolean,
): React.ReactElement => {
  const typeStr = getTypeString(propSchema);

  if (isConfigured && configuredValue !== undefined) {
    return (
      <div className="space-y-1">
        <p>
          <strong>Type:</strong> {typeStr}
        </p>
        <p>
          <strong>Value:</strong> {JSON.stringify(configuredValue)}
        </p>
        <p className="mt-2 text-xs">
          {`This input is configured via the node's configuration and cannot be connected via edges. To modify this input, please update the node's configuration.`}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p>
        <strong>Type:</strong> {typeStr}
      </p>
    </div>
  );
};

const getOutputTooltipContent = (propSchema: JSONSchema | undefined): React.ReactElement => {
  const typeStr = getTypeString(propSchema);
  return (
    <div>
      <p>
        <strong>Type:</strong> {typeStr}
      </p>
    </div>
  );
};

const InputOutputHandle = ({
  propName,
  type,
  ...rest
}: {
  propName: string;
  type: 'input' | 'output';
  connectable?: boolean;
  tooltipContent?: React.ReactNode;
  tooltipEnabled?: boolean;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  const updateNodeInternals = useUpdateNodeInternals();
  const id = useNodeId();
  useEffect(() => {
    if (id !== null) {
      updateNodeInternals(id);
    }
  }, [rest.connectable, id, updateNodeInternals]);
  return (
    <LabeledHandle
      key={propName}
      id={propName}
      labelClassName="text-xs"
      position={type === 'input' ? Position.Left : Position.Right}
      title={readableTitle}
      type={type === 'input' ? 'target' : 'source'}
      {...rest}
    />
  );
};

const EventOutputHandle = ({
  propName,
  eventName,
  ...rest
}: {
  propName: string;
  eventName: string;
  tooltipContent?: React.ReactNode;
  tooltipEnabled?: boolean;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  return (
    <LabeledHandle
      key={propName}
      id={`${eventName}###${propName}`}
      labelClassName="text-xs"
      position={Position.Right}
      title={readableTitle}
      type="source"
      {...rest}
    />
  );
};

const NodeEventRenderer = ({
  eventName,
  eventSchema,
  selectedRunId,
}: {
  eventName: string;
  eventSchema: NodeEvent | ResolvedNodeEventSchema;
  selectedRunId?: string;
}) => {
  const readableEventName = useMemo(() => createDisplayName(eventName), [eventName]);
  const outputJson = useMemo(() => toObjectSchema(eventSchema.data), [eventSchema]);
  return (
    <div key={eventName} className="flex flex-col gap-4 border-t py-2">
      <p className="text-center text-sm font-semibold">{readableEventName}</p>
      <div className="flex flex-col items-end justify-center gap-4">
        {Object.entries(outputJson.properties).map(([propName]) => {
          const propSchema = outputJson.properties[propName] as JSONSchema | undefined;

          return (
            <EventOutputHandle
              key={propName}
              eventName={eventName}
              propName={propName}
              tooltipContent={getOutputTooltipContent(propSchema)}
              tooltipEnabled={selectedRunId === undefined}
            />
          );
        })}
      </div>
    </div>
  );
};

const InputOutputNode = ({ nodeSchema, title }: { nodeSchema?: NodeSchema; title: string }) => {
  const {
    selectedRunId,
    runData,
    getNodeRunDetails,
    nodeRuntime,
    flow: { nodes, edges },
  } = useFlow();
  const nodeId = useNodeId();
  const { allInputs, inputsViaConfiguration, resolvedNodeSchema } = useNodeSchemaData({
    id: nodeId,
    edges,
    nodeRuntime,
    nodes,
  });
  const inputJson = useMemo(() => {
    if (resolvedNodeSchema !== undefined) {
      return resolvedNodeSchema.input;
    }
    return nodeSchema !== undefined
      ? (z.toJSONSchema(nodeSchema.input) as JSONSchema)
      : ({
          type: 'object',
          properties: {},
        } as JSONSchema);
  }, [nodeSchema, resolvedNodeSchema]);

  const outputJson = useMemo(() => {
    if (resolvedNodeSchema !== undefined) {
      return resolvedNodeSchema.output;
    }
    return nodeSchema !== undefined
      ? (z.toJSONSchema(nodeSchema.output) as JSONSchema)
      : ({
          type: 'object',
          properties: {},
        } as JSONSchema);
  }, [nodeSchema, resolvedNodeSchema]);

  const events = resolvedNodeSchema?.events ?? nodeSchema?.events;
  const eventEntries = useMemo(
    () => Object.entries(events ?? {}) as Array<[string, NodeEvent | ResolvedNodeEventSchema]>,
    [events],
  );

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
                  {allInputs.map(([propName]) => {
                    const propSchema = inputJson.properties?.[propName] as JSONSchema | undefined;
                    const configuredEntry = inputsViaConfiguration.find(
                      ([configName]) => configName === propName,
                    );
                    const isConfigured = configuredEntry !== undefined;
                    const configuredValue = configuredEntry?.[1];

                    return (
                      <InputOutputHandle
                        key={propName}
                        connectable={!isConfigured}
                        propName={propName}
                        tooltipContent={getInputTooltipContent(
                          propSchema,
                          configuredValue,
                          isConfigured,
                        )}
                        tooltipEnabled={selectedRunId === undefined}
                        type="input"
                      />
                    );
                  })}
                </div>
                <div className="flex flex-col items-end justify-center gap-4">
                  {Object.entries(outputJson.properties ?? {}).map(([propName]) => {
                    const propSchema = outputJson.properties?.[propName] as JSONSchema | undefined;

                    return (
                      <InputOutputHandle
                        key={propName}
                        propName={propName}
                        tooltipContent={getOutputTooltipContent(propSchema)}
                        tooltipEnabled={selectedRunId === undefined}
                        type="output"
                      />
                    );
                  })}
                </div>
              </div>
              {eventEntries.length > 0
                ? eventEntries.map(([eventName, eventSchema]) => (
                    <NodeEventRenderer
                      key={eventName}
                      eventName={eventName}
                      eventSchema={eventSchema}
                      selectedRunId={selectedRunId}
                    />
                  ))
                : null}
            </BaseNodeContent>
          </BaseNode>
        </TooltipTrigger>
        <NodeOutputTooltipContent
          getNodeRunDetails={getNodeRunDetails}
          selectedRunId={selectedRunId}
          tooltipDisplayed={tooltipDisplayed}
        />
      </Tooltip>
    </TooltipProvider>
  );
};

export default InputOutputNode;
