import { useMemo } from 'react';

import { Button } from '@workspace/ui/components/button';
import { X } from 'lucide-react';

import { useNodeSchema } from './use-node-schema';

import type { Node } from '@workflow-editor/types';

import { useFlow } from '../flow-context';

export const NodeInputsSection = ({ nodeData }: { nodeData: Node }) => {
  const { setEdges } = useFlow();
  const { selectedNode, selectedNodeEdges, allInputs } = useNodeSchema(nodeData);

  const inputsWithEdges = useMemo(() => {
    return allInputs.filter(([propName]) => {
      return selectedNodeEdges.some(
        (edge) => edge.target === selectedNode && edge.targetHandle === propName,
      );
    });
  }, [allInputs, selectedNodeEdges, selectedNode]);

  const handleDeleteEdge = (edgeId: string) => {
    setEdges((eds) => eds.filter((edge) => edge.id !== edgeId));
  };

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">Inputs</h3>
      <div className="border">
        {inputsWithEdges.length > 0 ? (
          <div className="divide-y">
            {inputsWithEdges.map(([propName]) => {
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
                        handleDeleteEdge(edge.id);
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
