import { useCallback, useMemo } from 'react';

import type { Edge } from '../../types';
import type { z } from 'zod';

import { createNodeRuntime, type ResolvedNodeSchema } from '../../core/node-runtime';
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

export const useNodeSchema = ({ id: selectedNode }: { id: string | null }) => {
  const {
    nodeSchemas,
    nodeHandlers,
    flow: { edges, nodes },
  } = useFlow();

  const nodeData = useMemo(() => {
    if (selectedNode === null) {
      return null;
    }
    const node = nodes.find((node) => node.id === selectedNode);
    return node ?? null;
  }, [nodes, selectedNode]);

  const nodeEdges = useMemo(
    () => edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode),
    [edges, selectedNode],
  );

  const nodeRuntime = useMemo(
    () =>
      createNodeRuntime({
        nodes,
        edges,
        nodeSchemas,
        nodeHandlers,
      }),
    [nodes, edges, nodeSchemas, nodeHandlers],
  );

  const resolvedNodeSchema = useMemo<ResolvedNodeSchema | undefined>(() => {
    if (nodeData === null) {
      return undefined;
    }
    return nodeRuntime.resolveNodeSchema(nodeData);
  }, [nodeData, nodeRuntime]);

  const inputSchema = useMemo(() => {
    return resolvedNodeSchema?.input ?? { type: 'object' as const, properties: {} };
  }, [resolvedNodeSchema]);

  const allInputs = useMemo(() => {
    return Object.entries(inputSchema.properties) as InputEntry[];
  }, [inputSchema.properties]);

  const filterAllInputs = useCallback(
    (hasEdge?: boolean, hasConfig?: boolean) => {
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
    },
    [allInputs, nodeData, nodeEdges, selectedNode],
  );

  const inputsViaEdges = useMemo(() => {
    return filterAllInputs(true);
  }, [filterAllInputs]);

  const inputsNotViaEdges = useMemo(() => {
    return filterAllInputs(false);
  }, [filterAllInputs]);

  const inputsViaConfiguration = useMemo(() => {
    return filterAllInputs(false, true);
  }, [filterAllInputs]);

  const inputsAvailableForConfiguration = useMemo(() => {
    return filterAllInputs(false, false);
  }, [filterAllInputs]);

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
