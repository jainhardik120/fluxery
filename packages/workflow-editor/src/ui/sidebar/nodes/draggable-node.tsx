import type { DragEvent } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@hardik-jain/ui/components/tooltip';

import { useFlow } from '../../flow-context';

export const DraggableNode = ({
  type,
  displayName,
  description,
}: {
  type: string;
  displayName: string;
  description: string;
}) => {
  const { setType } = useFlow();

  const onDragStart = (event: DragEvent<HTMLDivElement>, nodeType: string) => {
    setType(nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className="hover:bg-accent w-full border p-2 text-center transition-colors"
          draggable
          role="button"
          tabIndex={-1}
          onDragStart={(event) => {
            onDragStart(event, type);
          }}
        >
          <div className="text-sm font-medium">{displayName}</div>
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs" side="right">
        <p>{description}</p>
      </TooltipContent>
    </Tooltip>
  );
};
