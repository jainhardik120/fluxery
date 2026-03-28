'use client';

import { useMemo } from 'react';

import { ConditionalEdgeType } from '@fluxery/core';
import { ReactFlow, Controls, Background, Panel } from '@xyflow/react';

import { useFlow } from './flow-context';
import { ConditionalEdge } from './nodes/conditional-edge';
import { nodeTypes } from './nodes/node-renderer';

const edgeTypes = {
  [ConditionalEdgeType]: ConditionalEdge,
};

export * from './sidebar';

export const FluxeryContainer = ({ children }: { children: React.ReactNode }) => {
  return <div className="flex h-full w-full">{children}</div>;
};

export const FluxeryCore = ({ children }: { children?: React.ReactNode }) => {
  const { flow, nodeSchemas, nodeHandlers, theme } = useFlow();
  const resolvedNodeTypes = useMemo(
    () => nodeTypes(nodeSchemas, nodeHandlers),
    [nodeSchemas, nodeHandlers],
  );
  return (
    <div className="flex h-full w-full">
      <div className="h-full w-full flex-1">
        <ReactFlow
          colorMode={theme}
          edgeTypes={edgeTypes}
          fitView
          nodeTypes={resolvedNodeTypes}
          proOptions={{ hideAttribution: true }}
          {...flow}
          minZoom={0.1}
        >
          <Controls />
          <Background />
          {children}
        </ReactFlow>
      </div>
    </div>
  );
};

export const FluxeryTopRightPanel = ({ children }: { children: React.ReactNode }) => {
  return (
    <Panel className="m-4" position="top-right">
      {children}
    </Panel>
  );
};

export const FluxeryTopLeftPanel = ({ children }: { children: React.ReactNode }) => {
  return (
    <Panel className="flex gap-1" position="top-left">
      {children}
    </Panel>
  );
};
