import { useMemo } from 'react';

import { Position, useNodeId } from '@xyflow/react';
import { z } from 'zod';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import { LabeledHandle } from './labeled-handle';

import type { NodeEvents } from '../../types';

import { createDisplayName, humanizeCamelCase } from '../../core/utils';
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

const EventOutputs = ({ data, eventName }: { data: z.ZodObject; eventName: string }) => {
  const eventDataJson = useMemo(() => z.toJSONSchema(data), [data]);
  return (
    <div className="space-y-2 border-t pt-2">
      <div className="text-center text-xs">{createDisplayName(eventName)}</div>
      <div className="flex w-full flex-col items-end gap-2">
        {Object.entries(eventDataJson.properties ?? {}).map(([propName]) => (
          <LabeledHandle
            key={propName}
            id={`##${eventName}-${propName}`}
            labelClassName="text-xs"
            position={Position.Right}
            title={humanizeCamelCase(propName)}
            type="source"
          />
        ))}
      </div>
    </div>
  );
};

const InputOutputNode = ({
  input,
  output,
  title,
  events,
}: {
  input: z.ZodObject;
  output: z.ZodObject;
  title: string;
  events: NodeEvents;
}) => {
  const inputJson = useMemo(() => z.toJSONSchema(input), [input]);
  const outputJson = useMemo(() => z.toJSONSchema(output), [output]);
  const { nodes } = useFlow();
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
  return (
    <BaseNode className="w-56">
      <BaseNodeHeader className="relative border-b">
        <BaseHandle className="rounded-none" id="trigger" position={Position.Left} type="target" />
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
        <div className="flex flex-col">
          {Object.entries(events).map(([eventName, eventData]) => (
            <EventOutputs key={eventName} data={eventData.data} eventName={eventName} />
          ))}
        </div>
      </BaseNodeContent>
    </BaseNode>
  );
};

export default InputOutputNode;
