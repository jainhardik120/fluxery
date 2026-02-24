'use client';

import { useMemo } from 'react';

import { ConditionalEdgeType } from '@hardik-jain/workflow-editor-core';
import { ReactFlow, Controls, Background, Panel } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useFlow } from './flow-context';
import { ConditionalEdge } from './nodes/conditional-edge';
import { nodeTypes } from './nodes/node-renderer';

const edgeTypes = {
  [ConditionalEdgeType]: ConditionalEdge,
};

export * from './buttons';
export * from './sidebar';

export const FlowEditorContainer = ({ children }: { children: React.ReactNode }) => {
  return <div className="flex h-full w-full">{children}</div>;
};

export const FlowEditorCore = ({ children }: { children?: React.ReactNode }) => {
  const { flow, nodeSchemas, nodeHandlers, theme } = useFlow();
  const nnodeTypes = useMemo(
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
          nodeTypes={nnodeTypes}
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

export const FlowEditorTopRightPanel = ({ children }: { children: React.ReactNode }) => {
  return (
    <Panel className="m-4" position="top-right">
      {children}
    </Panel>
  );
};

export const FlowEditorTopLeftPanel = ({ children }: { children: React.ReactNode }) => {
  return (
    <Panel className="flex gap-1" position="top-left">
      {children}
    </Panel>
  );
};
