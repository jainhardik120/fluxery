'use client';

import { ReactFlow, ReactFlowProvider, Controls, Background } from '@xyflow/react';
import { useTheme } from 'next-themes';

import '@xyflow/react/dist/style.css';

import { FlowContextProvider, useFlow } from './flow-context';
import { ConditionalEdge } from './nodes/conditional-edge';
import { nodeTypes } from './nodes/node-renderer';
import Sidebar from './sidebar/sidebar';

import type { WorkflowData, WorkflowRun } from '../types';

const edgeTypes = {
  conditionalEdge: ConditionalEdge,
};

const DnDFlow = () => {
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    onDragOver,
    onDrop,
    isValidConnection,
  } = useFlow();
  const { resolvedTheme } = useTheme();
  return (
    <div className="flex h-full w-full">
      <div className="h-full w-full flex-1">
        <ReactFlow
          colorMode={(resolvedTheme ?? 'system') as 'light' | 'dark' | 'system'}
          edgeTypes={edgeTypes}
          edges={edges}
          fitView
          isValidConnection={isValidConnection}
          nodeTypes={nodeTypes}
          nodes={nodes}
          proOptions={{ hideAttribution: true }}
          onConnect={onConnect}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onEdgesChange={onEdgesChange}
          onNodesChange={onNodesChange}
        >
          <Controls />
          <Background />
        </ReactFlow>
      </div>
      <div className="h-full w-80 overflow-hidden border-l">
        <Sidebar />
      </div>
    </div>
  );
};

const FlowEditor = ({
  initialData,
  onDataChange,
  workflowId,
  workflowRuns,
}: {
  initialData: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  workflowId: string;
  workflowRuns?: WorkflowRun[];
}) => (
  <ReactFlowProvider>
    <FlowContextProvider
      initialData={initialData}
      workflowId={workflowId}
      workflowRuns={workflowRuns}
      onDataChange={onDataChange}
    >
      <DnDFlow />
    </FlowContextProvider>
  </ReactFlowProvider>
);

export default FlowEditor;
