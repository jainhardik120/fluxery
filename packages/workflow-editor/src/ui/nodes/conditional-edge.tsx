import { useMemo } from 'react';

import { createDisplayName, isEventHandle } from '@workflow-editor/core/utils';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { z } from 'zod';

import { useFlow } from '../flow-context';

const HumanizedString = ({ value }: { value: string }) => {
  const humanized = useMemo(() => createDisplayName(value), [value]);
  return <span>{humanized}</span>;
};

const ConditionalInput = ({
  source,
  sourceHandleId,
  data,
  id,
}: Pick<EdgeProps, 'source' | 'sourceHandleId' | 'data' | 'id'>) => {
  const {
    flow: { nodes, onEdgesChange, edges },
    nodeSchemas,
  } = useFlow();
  const sourceNode = useMemo(() => nodes.find((node) => node.id === source), [nodes, source]);
  const edge = useMemo(() => edges.find((edge) => edge.id === id), [edges, id]);
  const edgeOptions = useMemo(() => {
    if (sourceNode === undefined || sourceHandleId === undefined || sourceHandleId === null) {
      return [];
    }
    const sourceNodeType = sourceNode.type;
    if (sourceNodeType === undefined) {
      return [];
    }
    const sourceNodeSchema = nodeSchemas[sourceNodeType];
    if (sourceNodeSchema === undefined) {
      return [];
    }
    const event = isEventHandle(sourceHandleId);
    const outputSchema = event.isEvent
      ? sourceNodeSchema.events?.[event.eventName as string]?.data
      : sourceNodeSchema.output;
    if (outputSchema === undefined) {
      return [];
    }
    const schemaJson = z.toJSONSchema(outputSchema);
    const sourceHandle = event.isEvent ? (event.eventHandle as string | undefined) : sourceHandleId;
    if (sourceHandle === undefined) {
      return [];
    }
    const property = schemaJson.properties?.[sourceHandle];
    if (property === undefined || typeof property !== 'object') {
      return [];
    }
    if (property.type === 'boolean') {
      return [true, false];
    }
    if (property.type === 'string' && property.enum !== undefined) {
      return property.enum.filter((v) => v !== null);
    }
    return [];
  }, [sourceNode, sourceHandleId, nodeSchemas]);

  if (edge === undefined || edgeOptions.length === 0) {
    return null;
  }

  return (
    <Select
      value={data?.configuration === undefined ? undefined : JSON.stringify(data.configuration)}
      onValueChange={(value) => {
        const parsed = JSON.parse(value) as unknown as string | boolean | number;
        onEdgesChange([
          {
            type: 'replace',
            id: id,
            item: {
              ...edge,
              data: {
                ...edge.data,
                configuration: parsed,
              },
            },
          },
        ]);
      }}
    >
      <SelectTrigger className="bg-background dark:bg-background dark:hover:bg-background hover:bg-background w-[96px]">
        <SelectValue placeholder="Select" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {edgeOptions.map((option) => (
            <SelectItem key={option.toString()} value={JSON.stringify(option)}>
              <HumanizedString value={option.toString()} />
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};

export const ConditionalEdge = (props: EdgeProps) => {
  const {
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    style = {},
    markerEnd,
  } = props;
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <>
      <BaseEdge markerEnd={markerEnd} path={edgePath} style={style} />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan pointer-events-auto absolute"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
          }}
        >
          <ConditionalInput {...props} />
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
