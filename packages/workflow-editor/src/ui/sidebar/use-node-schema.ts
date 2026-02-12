import { useMemo } from 'react';

import { z } from 'zod';

import { useFlow } from '../flow-context';

export const useNodeSchema = ({ id: selectedNode }: { id: string | null }) => {
  const {
    nodeSchemas,
    flow: { edges, nodes },
  } = useFlow();

  const nodeData = useMemo(() => {
    if (selectedNode === null) {
      return null;
    }
    const node = nodes.find((node) => node.id === selectedNode);
    if (node === undefined) {
      return null;
    }
    return node;
  }, [nodes, selectedNode]);

  const nodeEdges = useMemo(
    () => edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode),
    [edges, selectedNode],
  );

  const inputSchema = useMemo(() => {
    const nodeType = nodeData?.type;
    if (nodeType === undefined) {
      return { properties: {} };
    }
    const schema = nodeSchemas[nodeType];
    if (schema === undefined) {
      return { properties: {} };
    }
    return z.toJSONSchema(schema.input);
  }, [nodeData, nodeSchemas]);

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
      nodeData?.data.configuration === null ||
      nodeData?.data.configuration === undefined ||
      typeof nodeData.data.configuration !== 'object'
    ) {
      return [];
    }
    return Object.entries(nodeData.data.configuration as Record<string, unknown>);
  }, [nodeData]);
  const inputsAvailableForConfiguration = useMemo(() => {
    return inputsNotViaEdges.filter(([propName]) => {
      if (
        nodeData?.data.configuration !== null &&
        nodeData?.data.configuration !== undefined &&
        typeof nodeData.data.configuration === 'object'
      ) {
        return !Object.keys(nodeData.data.configuration as Record<string, unknown>).includes(
          propName,
        );
      }
      return true;
    });
  }, [nodeData, inputsNotViaEdges]);

  return {
    selectedNode,
    nodeEdges,
    allInputs,
    inputsViaEdges,
    inputsViaConfiguration,
    inputsAvailableForConfiguration,
    inputsNotViaEdges,
  };
};
