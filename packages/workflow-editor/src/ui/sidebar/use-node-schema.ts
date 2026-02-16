import { useMemo } from 'react';

import type { NodeRuntime, ResolvedNodeSchema } from '../../core/runtime';
import type { Edge, ExecutionContext, Node } from '../../types';
import type { z } from 'zod';

import { useFlow } from '../flow-context';

type InputEntry = [string, z.core.JSONSchema._JSONSchema];

const hasValidConfiguration = (
  configuration: unknown,
): configuration is Record<string, unknown> => {
  return configuration !== null && configuration !== undefined && typeof configuration === 'object';
};

const hasIncomingEdge = (propName: string, edges: Edge[], nodeId: string | null): boolean => {
  return edges.some((edge) => edge.target === nodeId && edge.targetHandle === propName);
};

const isConfigured = (propName: string, configuration: unknown): boolean => {
  if (!hasValidConfiguration(configuration)) {
    return false;
  }
  return Object.keys(configuration).includes(propName);
};

type ResolveNodeSchemaArgs = {
  selectedNode: string | null;
  nodeRuntime: NodeRuntime<ExecutionContext>;
  nodes: Node[];
  edges: Edge[];
};

export const resolveNodeSchemaState = ({
  selectedNode,
  nodeRuntime,
  nodes,
  edges,
}: ResolveNodeSchemaArgs) => {
  const nodeData =
    selectedNode === null ? null : (nodes.find((node) => node.id === selectedNode) ?? null);

  const nodeEdges = edges.filter(
    (edge) => edge.source === selectedNode || edge.target === selectedNode,
  );

  const resolvedNodeSchema: ResolvedNodeSchema | undefined =
    nodeData === null ? undefined : nodeRuntime.resolveNodeSchema(nodeData);

  const inputSchema = resolvedNodeSchema?.input ?? { type: 'object' as const, properties: {} };

  const allInputs = Object.entries(inputSchema.properties) as InputEntry[];

  const filterAllInputs = (hasEdge?: boolean, hasConfig?: boolean) => {
    const nodeHasConfiguration =
      nodeData?.data.configuration !== undefined &&
      hasValidConfiguration(nodeData.data.configuration);

    return allInputs.filter(([propName]) => {
      const edgeExists = hasIncomingEdge(propName, nodeEdges, selectedNode);
      const configExists =
        nodeHasConfiguration && isConfigured(propName, nodeData.data.configuration);

      if (hasEdge === undefined && hasConfig === undefined) {
        return true;
      }
      if (hasEdge !== undefined && hasConfig !== undefined) {
        return hasEdge === edgeExists && hasConfig === configExists;
      }
      if (hasEdge !== undefined) {
        return hasEdge === edgeExists;
      }
      if (hasConfig !== undefined) {
        return hasConfig === configExists;
      }
      return true;
    });
  };

  const inputsViaEdges = filterAllInputs(true);
  const inputsNotViaEdges = filterAllInputs(false);
  const inputsViaConfiguration = filterAllInputs(false, true);
  const inputsAvailableForConfiguration = filterAllInputs(false, false);

  return {
    selectedNode,
    resolvedNodeSchema,
    nodeEdges,
    allInputs,
    inputsViaEdges,
    inputsViaConfiguration,
    inputsAvailableForConfiguration,
    inputsNotViaEdges,
  };
};

export const useNodeSchemaData = ({
  id,
  nodeRuntime,
  nodes,
  edges,
}: {
  id: string | null;
  nodeRuntime: NodeRuntime<ExecutionContext>;
  nodes: Node[];
  edges: Edge[];
}) => {
  return useMemo(() => {
    return resolveNodeSchemaState({
      selectedNode: id,
      nodeRuntime,
      nodes,
      edges,
    });
  }, [id, nodeRuntime, nodes, edges]);
};

export const useNodeSchema = ({ id }: { id: string | null }) => {
  const {
    nodeRuntime,
    flow: { edges, nodes },
  } = useFlow();

  return useNodeSchemaData({
    id,
    nodeRuntime,
    nodes,
    edges,
  });
};
