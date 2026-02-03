import { z } from 'zod';

import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import { NodeType } from '@/workflow/nodes/node-types';
import type { DependencyInfo, Edge, Node } from '@/workflow/types';

const buildDependencyMap = (
  nodes: Node[],
  edges: Edge[],
): Partial<Record<string, DependencyInfo[]>> => {
  const dependencyMap: Partial<Record<string, DependencyInfo[]>> = {};

  for (const node of nodes) {
    dependencyMap[node.id] = [];
  }

  for (const edge of edges) {
    const targetNodeId = edge.target;
    const dependencies = dependencyMap[targetNodeId] ?? [];
    const conditional = edge.targetHandle === 'trigger';
    dependencies.push({
      sourceNodeId: edge.source,
      sourceHandle: edge.sourceHandle ?? '',
      targetHandle: edge.targetHandle ?? '',
      conditional: conditional ? edge.data?.configuration : undefined,
    });
    dependencyMap[targetNodeId] = dependencies;
  }

  return dependencyMap;
};

const topologicalSort = (nodes: Node[], edges: Edge[]) => {
  const dependencyMap = buildDependencyMap(nodes, edges);
  const sorted: Node[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();

  const visit = (nodeId: string): void => {
    if (visited.has(nodeId)) {
      return;
    }
    if (visiting.has(nodeId)) {
      throw new Error(`Circular dependency detected at node: ${nodeId}`);
    }

    visiting.add(nodeId);
    const deps = dependencyMap[nodeId] ?? [];

    for (const dep of deps) {
      visit(dep.sourceNodeId);
    }

    visiting.delete(nodeId);
    visited.add(nodeId);

    const node = nodes.find((n) => n.id === nodeId);
    if (node !== undefined) {
      sorted.push(node);
    }
  };

  for (const node of nodes) {
    visit(node.id);
  }

  return { sorted, dependencyMap };
};

const getRequiredInputFields = (nodeType: string) => {
  const nodeDefinition = nodeSchemas[nodeType as NodeType];

  const inputSchema = nodeDefinition.input;

  const inputJson = z.toJSONSchema(inputSchema);
  return inputJson.properties ?? {};
};

const validateNodeInputs = (
  node: Node,
  edges: Edge[],
): { valid: boolean; missingInputs: string[] } => {
  const nodeType = node.type as NodeType;
  const inputs = getRequiredInputFields(nodeType);
  const requiredFields = Object.keys(inputs);
  const configuredInputs = new Set<string>(Object.keys(node.data.configuration ?? {}));
  const edgeInputs = new Set<string>(
    edges
      .filter((edge) => edge.target === node.id)
      .map((edge) => edge.targetHandle ?? '')
      .filter((handle) => handle !== ''),
  );
  const missingInputs: string[] = [];
  for (const field of requiredFields) {
    if (!configuredInputs.has(field) && !edgeInputs.has(field)) {
      missingInputs.push(field);
    }
  }
  return {
    valid: missingInputs.length === 0,
    missingInputs,
  };
};
export const validateWorkflow = (
  nodes: Node[],
  edges: Edge[],
):
  | { valid: false; errors: string[] }
  | { valid: true; dependencyMap: Partial<Record<string, DependencyInfo[]>> } => {
  const errors: string[] = [];

  if (nodes.length === 0) {
    errors.push('Workflow has no nodes');
    return { valid: true, dependencyMap: {} };
  }
  let dependencyMap: Partial<Record<string, DependencyInfo[]>> = {};
  try {
    const { dependencyMap: depMap } = topologicalSort(nodes, edges);
    dependencyMap = depMap;
  } catch (error) {
    if (error instanceof Error) {
      errors.push(error.message);
    }
  }

  const duplicates = nodes.map((n) => n.id).filter((id, index, arr) => arr.indexOf(id) !== index);
  if (duplicates.length > 0) {
    errors.push(`Duplicate node IDs found: ${duplicates.join(', ')}`);
  }

  for (const node of nodes) {
    const nodeType = node.type as NodeType;
    const nodeName = typeof node.data.label === 'string' ? node.data.label : node.id;
    if (!Object.values(NodeType).includes(nodeType)) {
      errors.push(`Node '${nodeName}' has invalid type: ${nodeType}`);
      continue;
    }
    const inputValidation = validateNodeInputs(node, edges);
    if (!inputValidation.valid) {
      errors.push(
        `Node '${nodeName}' is missing required inputs: ${inputValidation.missingInputs.join(', ')}`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    dependencyMap,
  };
};
