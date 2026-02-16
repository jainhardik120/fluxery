import { type Connection } from '@xyflow/react';

import type { Edge, ExecutionContext, Node } from '../../types';

import { getSchemaProperty, type NodeRuntime } from '../node-runtime';
import { isJsonSchemaSubset } from '../schema/schema-validator';
import { isEventHandle } from '../utils';

const filterEdges = (edges: Edge[], nodeId?: string, type?: 'source' | 'target') => {
  if (nodeId === undefined) {
    return edges;
  }
  if (type === 'source') {
    return edges.filter((edge) => edge.source === nodeId);
  }
  if (type === 'target') {
    return edges.filter((edge) => edge.target === nodeId);
  }
  return edges.filter((edge) => edge.source === nodeId || edge.target === nodeId);
};

export const validateConnection = (
  edge: Connection | Edge,
  nodes: Node[],
  edges: Edge[],
  nodeRuntime: NodeRuntime<ExecutionContext>,
) => {
  if (
    edge.targetHandle === undefined ||
    edge.targetHandle === null ||
    edge.sourceHandle === undefined ||
    edge.sourceHandle === null
  ) {
    return false;
  }
  if (edge.targetHandle === 'trigger') {
    const sourceNode = nodes.find((node) => node.id === edge.source);
    if (sourceNode === undefined) {
      return false;
    }
    const nodeType = sourceNode.type;
    if (nodeType === undefined) {
      return false;
    }
    return true;
  }
  const connectedEdges = filterEdges(edges, edge.target, 'target');
  const connectedEdgesNames = connectedEdges.map((edge) => edge.targetHandle);
  if (connectedEdgesNames.includes(edge.targetHandle)) {
    return false;
  }
  const targetNode = nodes.find((node) => node.id === edge.target);
  if (targetNode === undefined) {
    return false;
  }
  if (
    targetNode.data.configuration !== null &&
    targetNode.data.configuration !== undefined &&
    typeof targetNode.data.configuration === 'object' &&
    Object.keys(targetNode.data.configuration).includes(edge.targetHandle)
  ) {
    return false;
  }
  const sourceNode = nodes.find((node) => node.id === edge.source);
  if (sourceNode === undefined) {
    return false;
  }
  const sourceNodeType = sourceNode.type;
  const targetNodeType = targetNode.type;
  if (sourceNodeType === undefined || targetNodeType === undefined) {
    return false;
  }
  const sourceNodeSchema = nodeRuntime.resolveNodeSchema(sourceNode);
  const targetNodeSchema = nodeRuntime.resolveNodeSchema(targetNode);
  if (sourceNodeSchema === undefined || targetNodeSchema === undefined) {
    return false;
  }
  let sourceSchema = getSchemaProperty(sourceNodeSchema.output, edge.sourceHandle);
  const isEvent = isEventHandle(edge.sourceHandle);
  if (isEvent.isEvent) {
    sourceSchema = getSchemaProperty(
      sourceNodeSchema.events?.[isEvent.eventName]?.data,
      isEvent.eventHandle,
    );
  }
  const targetSchema = getSchemaProperty(targetNodeSchema.input, edge.targetHandle);
  if (sourceSchema === undefined || targetSchema === undefined) {
    return false;
  }
  return isJsonSchemaSubset(sourceSchema, targetSchema);
};
