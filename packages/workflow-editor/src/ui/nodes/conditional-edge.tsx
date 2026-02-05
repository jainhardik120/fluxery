import { useMemo } from 'react';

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

export const ConditionalEdge = ({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  source,
  sourceHandleId,
  data,
  id,
}: EdgeProps) => {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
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
    const outputSchema = sourceNodeSchema.output;
    const schemaJson = z.toJSONSchema(outputSchema);
    const property = schemaJson.properties?.[sourceHandleId];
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
          <Select
            value={
              data?.configuration === undefined ? undefined : JSON.stringify(data.configuration)
            }
            onValueChange={(value) => {
              const parsed = JSON.parse(value) as unknown as string | boolean | number;
              if (edge === undefined) {
                return;
              }
              onEdgesChange([
                {
                  type: 'replace',
                  id: id,
                  item: {
                    ...edge,
                    data: {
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
                    {option.toString()}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
