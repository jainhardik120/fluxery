import { memo } from 'react';

import {
  createNodeRuntime,
  type NodeHandlerRegistry,
  type NodeSchema,
  type NodeSchemas,
} from '@hardik-jain/workflow-editor-core';
import { createDisplayName } from '@hardik-jain/workflow-editor-core/utils';

import InputOutputNode from './input-output-node';

const makeNodeComponent = (type: string, nodeSchema?: NodeSchema) => {
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode nodeSchema={nodeSchema} title={title} />;
  });
  nodeComponent.displayName = title;
  return nodeComponent;
};

const getKnownNodeTypes = <Context,>(
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry<Context>,
) => {
  return Array.from([...Object.keys(nodeSchemas), ...Object.keys(nodeHandlers ?? {})]);
};

export const nodeTypes = <Context,>(
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry<Context>,
) =>
  Object.fromEntries(
    getKnownNodeTypes(nodeSchemas, nodeHandlers).map((type) => {
      if (
        nodeHandlers !== undefined &&
        Object.keys(nodeHandlers).includes(type) &&
        nodeHandlers[type]?.getRenderer !== undefined
      ) {
        return [type, nodeHandlers[type].getRenderer()];
      }
      return [type, makeNodeComponent(type, nodeSchemas[type])];
    }),
  ) as unknown as Record<string, React.FC>;

/* This is only used for rendering preview nodes in the sidebar for picking up new nodes */
export const nodes = <Context,>(
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry<Context>,
) => {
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
