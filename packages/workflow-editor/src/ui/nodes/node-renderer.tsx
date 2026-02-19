import { memo } from 'react';

import InputOutputNode from './input-output-node';
import MergeNode from './merge-node';

import type { NodeSchema, NodeSchemas } from '../../types';

import { createNodeRuntime, type NodeHandlerRegistry } from '../../core/runtime';
import { createDisplayName } from '../../core/utils';
import { MERGE_NODE_TYPE } from '../../nodes';

const makeNodeComponent = (type: string, nodeSchema?: NodeSchema) => {
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode nodeSchema={nodeSchema} title={title} />;
  });
  nodeComponent.displayName = title;
  return nodeComponent;
};

const getKnownNodeTypes = (nodeSchemas: NodeSchemas, nodeHandlers?: NodeHandlerRegistry) => {
  return Array.from(new Set([...Object.keys(nodeSchemas), ...Object.keys(nodeHandlers ?? {})]));
};

export const nodeTypes = (nodeSchemas: NodeSchemas, nodeHandlers?: NodeHandlerRegistry) =>
  Object.fromEntries(
    getKnownNodeTypes(nodeSchemas, nodeHandlers).map((type) => {
      if (type === MERGE_NODE_TYPE) {
        return [type, MergeNode];
      }
      return [type, makeNodeComponent(type, nodeSchemas[type])];
    }),
  ) as unknown as Record<string, React.FC>;

/* This is only used for rendering preview nodes in the sidebar for picking up new nodes */
export const nodes = (nodeSchemas: NodeSchemas, nodeHandlers?: NodeHandlerRegistry) => {
  const typeList = getKnownNodeTypes(nodeSchemas, nodeHandlers);
  const previewNodes = typeList.map((type, index) => ({
    id: `__preview__${index}__${type}`,
    type,
    position: { x: 0, y: 0 },
    data: { configuration: null },
  }));
  const nodeRuntime = createNodeRuntime({
    nodes: previewNodes,
    edges: [],
    nodeSchemas,
    nodeHandlers,
  });
  return typeList.flatMap((type, index) => {
    const resolved = nodeRuntime.resolveNodeSchemaById(`__preview__${index}__${type}`);
    if (resolved === undefined) {
      return [];
    }
    return [
      {
        type,
        displayName: createDisplayName(type),
        category: resolved.category,
        description: resolved.description,
      },
    ];
  });
};
