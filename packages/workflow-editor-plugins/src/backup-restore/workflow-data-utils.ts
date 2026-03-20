import type { Edge, Node, WorkflowData } from '@hardik-jain/workflow-editor-core';

export const serializeWorkflowData = (nodes: Node[], edges: Edge[]): WorkflowData => {
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: node.position,
      data: node.data,
      measured: node.measured,
    })),
    edges: edges.map((edge) => ({
      source: edge.source,
      sourceHandle: edge.sourceHandle,
      target: edge.target,
      targetHandle: edge.targetHandle,
      id: edge.id,
      data: edge.data,
      type: edge.type,
      animated: edge.animated,
    })),
  };
};
