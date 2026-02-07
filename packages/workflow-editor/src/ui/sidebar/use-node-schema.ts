import { useMemo } from 'react';

import { z } from 'zod';

import type { Node } from '@workflow-editor/types';

import { useFlow } from '../flow-context';

export const useNodeSchema = (nodeData: Node) => {
  const {
    selectedNode,
    nodeSchemas,
    flow: { edges },
  } = useFlow();

  const selectedNodeEdges = useMemo(
    () => edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode),
    [edges, selectedNode],
  );

  const inputSchema = useMemo(() => {
    const nodeType = nodeData.type;
    if (nodeType === undefined) {
      return { properties: {} };
    }
    const schema = nodeSchemas[nodeType];
    if (schema === undefined) {
      return { properties: {} };
    }
    return z.toJSONSchema(schema.input);
  }, [nodeData.type, nodeSchemas]);

  const allInputs = useMemo(() => {
    if (inputSchema.properties === undefined) {
      return [];
    }
    return Object.entries(inputSchema.properties);
  }, [inputSchema.properties]);

  return { selectedNode, selectedNodeEdges, inputSchema, allInputs };
};
