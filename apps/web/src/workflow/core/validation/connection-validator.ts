import { type Connection } from '@xyflow/react';
import { z } from 'zod';

import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import type { NodeType } from '@/workflow/nodes/node-types';
import type { Edge, Node } from '@/workflow/types';

import { isJsonSchemaSubset } from './schema-validator';

const testTrigger = (sourceNodeType: NodeType, sourceHandle: string) => {
  const outputSchema = nodeSchemas[sourceNodeType].output;
  const schemaJson = z.toJSONSchema(outputSchema);
  const property = schemaJson.properties?.[sourceHandle];
  if (property === undefined || typeof property !== 'object') {
    return false;
  }
  if (property.type === 'boolean') {
    return true;
  }
  if (property.type === 'string' && property.enum !== undefined) {
    return true;
  }
  return false;
};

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

export const validateConnection = (edge: Connection | Edge, nodes: Node[], edges: Edge[]) => {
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
    const nodeType = sourceNode.type as NodeType;
    return testTrigger(nodeType, edge.sourceHandle);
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
  const sourceSchema = z.toJSONSchema(nodeSchemas[sourceNode.type as NodeType].output).properties?.[
    edge.sourceHandle
  ];
  const targetSchema = z.toJSONSchema(nodeSchemas[targetNode.type as NodeType].input).properties?.[
    edge.targetHandle
  ];
  if (sourceSchema === undefined || targetSchema === undefined) {
    return false;
  }
  return isJsonSchemaSubset(sourceSchema, targetSchema);
};
