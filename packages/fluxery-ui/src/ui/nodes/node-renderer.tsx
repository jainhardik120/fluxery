import { memo } from 'react';

import {
  createNodeRuntime,
  type NodeHandlerRegistry,
  type NodeSchema,
  type NodeSchemas,
} from '@fluxery/core';
import { createDisplayName } from '@fluxery/core/utils';

import InputOutputNode from './input-output-node';

import type { NodeTypes } from '@xyflow/react';

type FlowNodeComponent = NonNullable<NodeTypes[string]>;

const asFlowNodeComponent = <Props,>(component: React.ComponentType<Props>): FlowNodeComponent =>
  component as unknown as FlowNodeComponent;

const makeNodeComponent = (type: string, nodeSchema?: NodeSchema) => {
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode nodeSchema={nodeSchema} title={title} />;
  });
  nodeComponent.displayName = title;
  return asFlowNodeComponent(nodeComponent);
};

const getKnownNodeTypes = <Context,>(
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry<Context>,
): string[] =>
  Array.from(new Set([...Object.keys(nodeSchemas), ...Object.keys(nodeHandlers ?? {})]));

export const nodeTypes = <Context,>(
  nodeSchemas: NodeSchemas,
  nodeHandlers?: NodeHandlerRegistry<Context>,
): NodeTypes => {
  const resolvedNodeTypes: NodeTypes = {};

  for (const type of getKnownNodeTypes(nodeSchemas, nodeHandlers)) {
    const handlerRenderer = nodeHandlers?.[type]?.getRenderer;
    resolvedNodeTypes[type] =
      handlerRenderer !== undefined
        ? asFlowNodeComponent(handlerRenderer())
        : makeNodeComponent(type, nodeSchemas[type]);
  }

  return resolvedNodeTypes;
};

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
