import type { DragEvent } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@fluxery/design-system/components/tooltip';

export const DraggableNode = ({
  type,
  displayName,
  description,
  onTypeSelect,
}: {
  type: string;
  displayName: string;
  description: string;
  onTypeSelect: (type: string) => void;
}) => {
  const onDragStart = (event: DragEvent<HTMLDivElement>, nodeType: string) => {
    onTypeSelect(nodeType);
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
