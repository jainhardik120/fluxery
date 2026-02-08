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

  const nodeEdges = useMemo(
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

  const inputsViaEdges = useMemo(() => {
    return allInputs.filter(([propName]) => {
      return nodeEdges.some(
        (edge) => edge.target === selectedNode && edge.targetHandle === propName,
      );
    });
  }, [allInputs, nodeEdges, selectedNode]);

  const inputsNotViaEdges = useMemo(() => {
    return allInputs.filter(([propName]) => {
      const hasEdge = nodeEdges.some(
        (edge) => edge.target === selectedNode && edge.targetHandle === propName,
      );
      return !hasEdge;
    });
  }, [allInputs, nodeEdges, selectedNode]);

  const inputsViaConfiguration = useMemo(() => {
    if (
      nodeData.data.configuration === null ||
      nodeData.data.configuration === undefined ||
      typeof nodeData.data.configuration !== 'object'
    ) {
      return [];
    }
    return Object.entries(nodeData.data.configuration as Record<string, unknown>);
  }, [nodeData.data.configuration]);

  const inputsAvailableForConfiguration = useMemo(() => {
    return inputsNotViaEdges.filter(([propName]) => {
      if (
        nodeData.data.configuration !== null &&
        nodeData.data.configuration !== undefined &&
        typeof nodeData.data.configuration === 'object'
      ) {
        return !Object.keys(nodeData.data.configuration as Record<string, unknown>).includes(
          propName,
        );
      }
      return true;
    });
  }, [nodeData.data.configuration, inputsNotViaEdges]);

  return {
    selectedNode,
    nodeEdges,
    inputsViaEdges,
    inputsViaConfiguration,
    inputsAvailableForConfiguration,
    inputsNotViaEdges,
  };
};
