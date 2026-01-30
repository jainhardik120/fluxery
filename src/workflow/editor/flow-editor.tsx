'use client';

import { ReactFlow, Controls, Background } from '@xyflow/react';
import { useTheme } from 'next-themes';

import '@xyflow/react/dist/style.css';

import { useFlow } from './flow-context';
import { ConditionalEdge } from './nodes/conditional-edge';
import { nodeTypes } from './nodes/node-renderer';
import Sidebar from './sidebar/sidebar';

const edgeTypes = {
  conditionalEdge: ConditionalEdge,
};

const DnDFlow = () => {
  const { flow } = useFlow();
  const { resolvedTheme } = useTheme();
  return (
    <div className="flex h-full w-full">
      <div className="h-full w-full flex-1">
        <ReactFlow
          colorMode={(resolvedTheme ?? 'system') as 'light' | 'dark' | 'system'}
          edgeTypes={edgeTypes}
          fitView
          nodeTypes={nodeTypes}
          proOptions={{ hideAttribution: true }}
          {...flow}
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

export default DnDFlow;
