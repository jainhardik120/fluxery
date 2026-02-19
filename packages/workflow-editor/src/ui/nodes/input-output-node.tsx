import { useEffect, useMemo } from 'react';

import { Position, useNodeId, useUpdateNodeInternals } from '@xyflow/react';
import { z } from 'zod';

import { LabeledHandle } from './labeled-handle';
import { SchemaNodeShell } from './schema-node-shell';

import { toObjectSchema, type ResolvedNodeEventSchema } from '../../core/runtime';
import { jsonSchemaToTypeString } from '../../core/schema/json-schema-to-type-string';
import { createDisplayName } from '../../core/utils';
import { type NodeEvent, type NodeSchema } from '../../types';
import { useFlow } from '../flow-context';
import { useNodeSchemaData } from '../sidebar/use-node-schema';

type JSONSchema = z.core.JSONSchema.JSONSchema;

const DisplayType = ({ schema }: { schema: JSONSchema }) => {
  const typeStr = useMemo(() => jsonSchemaToTypeString(schema), [schema]);
  if (typeStr.split('\n').length > 1) {
    return (
      <div>
        <strong>Type:</strong>
        <pre className="text-xs">
          <code>{typeStr}</code>
        </pre>
      </div>
    );
  }
  return (
    <p>
      <strong>Type:</strong> {typeStr}
    </p>
  );
};

const getInputTooltipContent = (
  propSchema: JSONSchema | undefined,
  configuredValue: unknown,
  isConfigured: boolean,
): React.ReactElement => {
  if (isConfigured && configuredValue !== undefined) {
    return (
      <div className="space-y-1">
        <DisplayType schema={propSchema ?? {}} />
        <p>
          <strong>Value:</strong> {JSON.stringify(configuredValue)}
        </p>
      </div>
    );
  }

  return (
    <div>
      <DisplayType schema={propSchema ?? {}} />
    </div>
  );
};

const getOutputTooltipContent = (propSchema: JSONSchema | undefined): React.ReactElement => {
  return (
    <div>
      <DisplayType schema={propSchema ?? {}} />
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
    nodeRuntime,
    flow: { nodes, edges },
  } = useFlow();
  const nodeId = useNodeId();
  const { allInputs, inputsViaConfiguration, resolvedNodeSchema, config } = useNodeSchemaData({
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

  return (
    <SchemaNodeShell className="w-56" title={title}>
      <div className="grid grid-cols-2 gap-2 py-2">
        <div className="flex flex-col items-start justify-center gap-4">
          {allInputs.map(([propName]) => {
            const propSchema = inputJson.properties?.[propName] as JSONSchema | undefined;
            const configuredEntry = inputsViaConfiguration.find(
              ([configName]) => configName === propName,
            );
            const isConfigured = configuredEntry !== undefined;
            const configuredValue = config[propName];

            return (
              <InputOutputHandle
                key={propName}
                connectable={!isConfigured}
                propName={propName}
                tooltipContent={getInputTooltipContent(propSchema, configuredValue, isConfigured)}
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
    </SchemaNodeShell>
  );
};

export default InputOutputNode;
