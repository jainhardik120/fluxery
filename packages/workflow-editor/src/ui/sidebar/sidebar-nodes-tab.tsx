import { useMemo } from 'react';

import { createDisplayName } from '@workflow-editor/core/utils/index';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { TooltipProvider } from '@workspace/ui/components/tooltip';

import { DraggableNode } from './draggable-node';

import { useFlow } from '../flow-context';
import { nodes } from '../nodes/node-renderer';

export const SidebarNodesTab = () => {
  const { nodeSchemas } = useFlow();

  const categorizedNodes = useMemo(() => {
    const categorizedNodes: Partial<
      Record<string, { type: string; displayName: string; description: string }[]>
    > = {};
    const nnodes = nodes(nodeSchemas);
    for (const node of nnodes) {
      const nSchema = nodeSchemas[node.type];
      if (nSchema === undefined) {
        continue;
      }
      const { category } = nSchema;
      categorizedNodes[category] ??= [];
      categorizedNodes[category].push(node);
    }
    return categorizedNodes;
  }, [nodeSchemas]);

  return (
    <TooltipProvider>
      <ScrollArea className="h-full w-full px-4 pt-4">
        <div className="space-y-4">
          {Object.entries(categorizedNodes).map(([category, nodes]) => (
            <div key={category}>
              <h3 className="mb-2 text-sm font-semibold">{createDisplayName(category)}</h3>
              <div className="space-y-2">
                {nodes?.map((node) => (
                  <DraggableNode
                    key={node.type}
                    description={node.description}
                    displayName={node.displayName}
                    type={node.type}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </TooltipProvider>
  );
};

SidebarNodesTab.__sidebarTabId = 'nodes';
SidebarNodesTab.__sidebarTabOrder = 0;
SidebarNodesTab.__renderTrigger = () => 'Nodes';
SidebarNodesTab.__contentClassName = 'min-h-0';
