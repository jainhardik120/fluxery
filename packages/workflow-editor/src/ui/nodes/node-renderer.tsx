import { memo } from 'react';

import InputOutputNode from './input-output-node';

import type { NodeSchema, NodeSchemas } from '../../types';

import { createDisplayName } from '../../core/utils';

const makeNodeComponent = (type: string, nodeSchema: NodeSchema) => {
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode nodeSchema={nodeSchema} title={title} />;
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
