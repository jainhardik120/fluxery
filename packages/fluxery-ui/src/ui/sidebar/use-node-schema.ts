import { useMemo } from 'react';

import type { FluxeryConfigRecord } from '../flow-types';
import type { NodeRuntime, ResolvedNodeSchema, Edge, Node } from '@fluxery/core';
import type { z } from 'zod';

export type InputEntry = [string, z.core.JSONSchema._JSONSchema];

const hasValidConfiguration = (configuration: unknown): configuration is FluxeryConfigRecord => {
  return configuration !== null && configuration !== undefined && typeof configuration === 'object';
};

const hasIncomingEdge = (propName: string, edges: Edge[], nodeId: string | null): boolean => {
  return edges.some((edge) => edge.target === nodeId && edge.targetHandle === propName);
};

const isConfigured = (propName: string, configuration: unknown): boolean => {
  if (!hasValidConfiguration(configuration)) {
    return false;
  }
  return propName in configuration;
};

type ResolveNodeSchemaArgs<Context> = {
  selectedNode: string | null;
  nodeRuntime: NodeRuntime<Context>;
  nodes: Node[];
  edges: Edge[];
};

export const resolveNodeSchemaState = <Context>({
  selectedNode,
  nodeRuntime,
  nodes,
  edges,
}: ResolveNodeSchemaArgs<Context>) => {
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
    config: hasValidConfiguration(nodeData?.data.configuration) ? nodeData.data.configuration : {},
  };
};

export const useNodeSchemaData = <Context>({
  id,
  nodeRuntime,
  nodes,
  edges,
}: {
  id: string | null;
  nodeRuntime: NodeRuntime<Context>;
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
