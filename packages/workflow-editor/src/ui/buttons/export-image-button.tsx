import { useCallback, type ComponentPropsWithoutRef } from 'react';

import { Button } from '@workspace/ui/components/button';
import { useReactFlow } from '@xyflow/react';
import { toPng } from 'html-to-image';
import { Download } from 'lucide-react';

import { useFlow } from '../flow-context';

export const ExportImageButton = (props: ComponentPropsWithoutRef<typeof Button>) => {
  const { getViewport, fitView, setViewport } = useReactFlow();
  const { workflowId } = useFlow();

  const exportAsImage = useCallback(async () => {
    // Target the full .react-flow container so theme CSS variables and edge
    // SVGs are included in the capture.
    const flowElement = document.querySelector('.react-flow') as HTMLElement | null;
    if (flowElement === null) return;

    // Save the current viewport so we can restore it after capture.
    const previousViewport = getViewport();

    // Fit the view to show all nodes before capturing.
    await fitView({ padding: 0.2 });

    // Small delay to let the viewport transition settle.
    const SETTLE_DELAY = 100;
    await new Promise<void>((resolve) => {
      setTimeout(resolve, SETTLE_DELAY);
    });

    // Detect current theme from React Flow's color mode class.
    const isDark = flowElement.classList.contains('dark');
    const bgColor = isDark ? '#1a1a1a' : '#ffffff';

    const { width, height } = flowElement.getBoundingClientRect();

    const dataUrl = await toPng(flowElement, {
      backgroundColor: bgColor,
      width,
      height,
      style: {
        width: `${String(width)}px`,
        height: `${String(height)}px`,
      },
      // Exclude minimap, controls, and panels from the export.
      filter: (node) => {
        return !(
          node instanceof HTMLElement &&
          typeof node.className === 'string' &&
          (node.className.includes('react-flow__minimap') ||
            node.className.includes('react-flow__controls') ||
            node.className.includes('react-flow__panel'))
        );
      },
    });

    // Restore the previous viewport.
    await setViewport(previousViewport);

    const link = document.createElement('a');
    link.download = `workflow-${workflowId}.png`;
    link.href = dataUrl;
    link.click();
  }, [workflowId, getViewport, fitView, setViewport]);

  return (
    <Button
      size="icon"
      title="Download as image"
      variant="outline"
      {...props}
      onClick={(e) => {
        void exportAsImage();
        props.onClick?.(e);
      }}
    >
      {props.children ?? <Download className="h-4 w-4" />}
    </Button>
  );
};
