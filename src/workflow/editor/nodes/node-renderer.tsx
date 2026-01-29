import { memo } from 'react';

import InputOutputNode from './input-output-node';

import type { NodeType } from '../../nodes/node-types';

import { createDisplayName } from '../../core/utils';
import { nodeSchemas } from '../../nodes/node-schemas';

const makeNodeComponent = <T extends NodeType>(type: T) => {
  const { input, output, events } = nodeSchemas[type];
  const title = createDisplayName(type);

  const nodeComponent = memo(() => {
    return <InputOutputNode events={events} input={input} output={output} title={title} />;
  });
  nodeComponent.displayName = title;
  return nodeComponent;
};

export const nodeTypes = Object.fromEntries(
  Object.keys(nodeSchemas).map((key) => {
    const type = key as NodeType;
    return [type, makeNodeComponent(type)];
  }),
) as unknown as Record<NodeType, React.FC>;

export const nodes = Object.entries(nodeSchemas).map(([key, schema]) => {
  const type = key as NodeType;
  const displayName = createDisplayName(type);
  const { category, description } = schema;
  return { type, displayName, category, description };
});
