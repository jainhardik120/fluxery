import { memo } from 'react';

import { createDisplayName } from '@workflow-editor/core/utils/index';

import InputOutputNode from './input-output-node';

import type { NodeSchema, NodeSchemas } from '@workflow-editor/types';

const makeNodeComponent = (type: string, nodeSchema: NodeSchema) => {
  const { input, output } = nodeSchema;
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode input={input} output={output} title={title} />;
  });
  nodeComponent.displayName = title;
  return nodeComponent;
};

export const nodeTypes = (nodeSchemas: NodeSchemas) =>
  Object.fromEntries(
    Object.entries(nodeSchemas).map(([key, schema]) => {
      return [key, makeNodeComponent(key, schema)];
    }),
  ) as unknown as Record<string, React.FC>;

export const nodes = (nodeSchemas: NodeSchemas) =>
  Object.entries(nodeSchemas).map(([key, schema]) => {
    const type = key;
    const displayName = createDisplayName(type);
    const { category, description } = schema;
    return { type, displayName, category, description };
  });
