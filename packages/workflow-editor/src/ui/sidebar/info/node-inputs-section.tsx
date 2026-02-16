import { Button } from '@hardik-jain/ui/components/button';
import { X } from 'lucide-react';

import type { Edge } from '../../../types';
import type { z } from 'zod';

export const NodeInputsSection = ({
  selectedNode,
  selectedNodeEdges,
  inputsViaEdges,
  onDeleteEdge,
}: {
  selectedNode: string | null;
  selectedNodeEdges: Edge[];
  inputsViaEdges: [string, z.core.JSONSchema._JSONSchema][];
  onDeleteEdge: (edgeId: string) => void;
}) => {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">Inputs</h3>
      <div className="border">
        {inputsViaEdges.length > 0 ? (
          <div className="divide-y">
            {inputsViaEdges.map(([propName]) => {
              const edge = selectedNodeEdges.find(
                (e) => e.target === selectedNode && e.targetHandle === propName,
              );
              return (
                <div key={propName} className="flex items-center justify-between gap-2 p-2 text-sm">
                  <div className="flex flex-col">
                    <span className="font-medium">{propName}</span>
                    <span className="text-muted-foreground text-xs">
                      Connected from: {edge?.source}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      if (edge?.id !== undefined) {
                        onDeleteEdge(edge.id);
                      }
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-muted-foreground p-3 text-xs">No connected inputs</p>
        )}
      </div>
    </div>
  );
};
