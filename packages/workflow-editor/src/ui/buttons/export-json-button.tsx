import { useCallback, type ComponentPropsWithoutRef } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { FileJson } from 'lucide-react';

import { useFlow } from '../flow-context';
import { serializeWorkflowData } from '../workflow-data-utils';

export const ExportJsonButton = (props: ComponentPropsWithoutRef<typeof Button>) => {
  const {
    workflowId,
    flow: { nodes, edges },
  } = useFlow();

  const exportAsJson = useCallback(() => {
    const data = serializeWorkflowData(nodes, edges);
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
