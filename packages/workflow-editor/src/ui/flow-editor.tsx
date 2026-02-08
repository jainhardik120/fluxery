'use client';
import { useMemo } from 'react';

import { Button } from '@workspace/ui/components/button';
import { ReactFlow, Controls, Background, Panel } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useFlow } from './flow-context';
import { ConditionalEdge } from './nodes/conditional-edge';
import { nodeTypes } from './nodes/node-renderer';
import Sidebar from './sidebar/sidebar';

const edgeTypes = {
  conditionalEdge: ConditionalEdge,
};

const FlowEditor = ({ theme }: { theme: 'light' | 'dark' | 'system' }) => {
  const { flow, selectedRunId, setRunId, nodeSchemas } = useFlow();
  const nnodeTypes = useMemo(() => nodeTypes(nodeSchemas), [nodeSchemas]);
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
        >
          <Controls />
          <Background />
          {selectedRunId === undefined ? null : (
            <Panel className="m-4" position="top-right">
              <Button
                variant="destructive"
                onClick={() => {
                  setRunId(undefined);
                }}
              >
                Exit Run View
              </Button>
            </Panel>
          )}
        </ReactFlow>
      </div>
      <div className="h-full w-80 overflow-hidden border-l">
        <Sidebar />
      </div>
    </div>
  );
};

export default FlowEditor;
