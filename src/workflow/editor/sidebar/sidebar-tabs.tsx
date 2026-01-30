import { useMemo } from 'react';

import { format } from 'date-fns';
import { useQueryStates } from 'nuqs';
import { parseAsString } from 'nuqs/server';

import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';

import { DraggableNode } from './draggable-node';
import { NodeConfigurationSection, NodeInputsSection } from './node-configuration';

import type { NodeCategory, NodeType } from '../../nodes/node-types';
import type { Node } from '../../types';

import { createDisplayName } from '../../core/utils';
import { nodeSchemas } from '../../nodes/node-schemas';
import { useFlow } from '../flow-context';
import { nodes } from '../nodes/node-renderer';

const dateFormat = 'MMM d, h:mm:ss a';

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

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return 'default';
    case 'FAILED':
      return 'destructive';
    case 'RUNNING':
      return 'secondary';
    default:
      return 'outline';
  }
};

const runIdParser = {
  runId: parseAsString,
};
export const RunsTab = () => {
  const { workflowRuns } = useFlow();
  const [params, setParams] = useQueryStates(runIdParser, { shallow: false });
  if (workflowRuns === undefined || workflowRuns.length === 0) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center p-4 text-center text-sm">
        No workflow runs yet
      </div>
    );
  }

  return (
    <ScrollArea className="h-full w-full p-4">
      <div className="space-y-2">
        {workflowRuns.map((edge) => {
          const run = edge.node;
          const queuedAt = new Date(run.queuedAt as string);
          const startedAt = run.startedAt !== undefined ? new Date(run.startedAt as string) : null;
          const endedAt = run.endedAt !== undefined ? new Date(run.endedAt as string) : null;

          return (
            <button
              key={run.id as string}
              className="border-border bg-card hover:bg-accent/50 w-full border p-3 transition-colors"
              onClick={async () => {
                await setParams({ ...params, runId: run.id as string });
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-start">
                  <Badge variant={getStatusVariant(run.status as string)}>{run.status}</Badge>
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>Queued:</span>
                    <span>{format(queuedAt, dateFormat)}</span>
                  </div>
                  {startedAt !== null && (
                    <div className="flex justify-between">
                      <span>Started:</span>
                      <span>{format(startedAt, dateFormat)}</span>
                    </div>
                  )}
                  {endedAt !== null && (
                    <div className="flex justify-between">
                      <span>Ended:</span>
                      <span>{format(endedAt, dateFormat)}</span>
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
};
