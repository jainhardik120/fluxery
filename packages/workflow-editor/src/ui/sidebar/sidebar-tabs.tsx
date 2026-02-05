import { useMemo } from 'react';

import { createDisplayName } from '@workflow-editor/core/utils/index';
import { Badge } from '@workspace/ui/components/badge';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { TooltipProvider } from '@workspace/ui/components/tooltip';
import { format } from 'date-fns';

import { DraggableNode } from './draggable-node';
import { NodeConfigurationSection, NodeInputsSection } from './node-configuration';

import type { Node } from '@workflow-editor/types';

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
      <ScrollArea className="h-full w-full p-4">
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

export const RunsTab = () => {
  const { workflowRuns, setRunId } = useFlow();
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
        {workflowRuns.map((run) => {
          const { queuedAt, startedAt, endedAt } = run;

          return (
            <button
              key={run.id as string}
              className="border-border bg-card hover:bg-accent/50 w-full border p-3 transition-colors"
              onClick={() => {
                setRunId(run.id as string);
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-start">
                  <Badge variant={getStatusVariant(run.status as string)}>{run.status}</Badge>
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  {queuedAt !== null && (
                    <div className="flex justify-between">
                      <span>Queued:</span>
                      <span>{format(queuedAt, dateFormat)}</span>
                    </div>
                  )}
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
