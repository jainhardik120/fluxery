import { useMemo } from 'react';

import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';

import { DraggableNode } from './draggable-node';
import { NodeConfigurationSection, NodeInputsSection } from './node-configuration';

import type { NodeCategory, NodeType } from '../../nodes/node-types';
import type { Node } from '../../types';

import { createDisplayName } from '../../core/utils';
import { nodeSchemas } from '../../nodes/node-schemas';
import { nodes } from '../nodes/node-renderer';

export const NodeInfoTab = ({ selectedNodeData }: { selectedNodeData: Node | undefined }) => {
  if (selectedNodeData === undefined) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center text-sm">
        Select a node to view details
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <NodeInputsSection nodeData={selectedNodeData} />
      <NodeConfigurationSection nodeData={selectedNodeData} />
    </div>
  );
};

export const NodesTab = () => {
  const categorizedNodes = useMemo(() => {
    const categorizedNodes: Partial<
      Record<NodeCategory, { type: NodeType; displayName: string; description: string }[]>
    > = {};
    for (const node of nodes) {
      const { category } = nodeSchemas[node.type];
      categorizedNodes[category] ??= [];
      categorizedNodes[category].push(node);
    }
    return categorizedNodes;
  }, []);

  return (
    <TooltipProvider>
      <ScrollArea className="h-full w-full p-4">
        <div className="space-y-4">
          {Object.entries(categorizedNodes).map(([category, nodes]) => (
            <div key={category}>
              <h3 className="mb-2 text-sm font-semibold">
                {createDisplayName(category as NodeCategory)}
              </h3>
              <div className="space-y-2">
                {nodes.map((node) => (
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
