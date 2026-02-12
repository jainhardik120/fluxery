import { useCallback, type ComponentPropsWithoutRef } from 'react';

import { Button } from '@workspace/ui/components/button';
import { FileJson } from 'lucide-react';

import type { WorkflowData } from '@workflow-editor/types';

import { useFlow } from '../flow-context';

export const ExportJsonButton = (props: ComponentPropsWithoutRef<typeof Button>) => {
  const {
    workflowId,
    flow: { nodes, edges },
  } = useFlow();

  const exportAsJson = useCallback(() => {
    const data: WorkflowData = {
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type,
        position: node.position,
        data: node.data,
        measured: node.measured,
      })),
      edges: edges.map((edge) => ({
        source: edge.source,
        sourceHandle: edge.sourceHandle,
        target: edge.target,
        targetHandle: edge.targetHandle,
        id: edge.id,
        data: edge.data,
        type: edge.type,
        animated: edge.animated,
      })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `workflow-${workflowId}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }, [nodes, edges, workflowId]);

  return (
    <Button
      size="icon"
      title="Export as JSON"
      variant="outline"
      {...props}
      onClick={(e) => {
        exportAsJson();
        props.onClick?.(e);
      }}
    >
      {props.children ?? <FileJson className="h-4 w-4" />}
    </Button>
  );
};
