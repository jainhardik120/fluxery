import { useMemo, useState } from 'react';

import { Settings, X } from 'lucide-react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';

import { JsonConfigurationDialog } from './json-configuration-dialog';

import type { NodeType } from '../../nodes/node-types';
import type { Node } from '../../types';

import { nodeSchemas } from '../../nodes/node-schemas';
import { useFlow } from '../flow-context';

export const NodeInputsSection = ({ nodeData }: { nodeData: Node }) => {
  const {
    selectedNode,
    flow: { edges },
    setEdges,
  } = useFlow();

  const selectedNodeEdges = useMemo(
    () => edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode),
    [edges, selectedNode],
  );

  // Get input schema for the selected node
  const inputSchema = useMemo(() => {
    const schema = nodeSchemas[nodeData.type as NodeType];
    return z.toJSONSchema(schema.input);
  }, [nodeData.type]);

  // Get all input properties from the schema
  const allInputs = useMemo(() => {
    if (inputSchema.properties === undefined) {
      return [];
    }
    return Object.entries(inputSchema.properties);
  }, [inputSchema.properties]);

  // Get inputs that have edges connected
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

export const NodeConfigurationSection = ({ nodeData }: { nodeData: Node }) => {
  const {
    selectedNode,
    flow: { edges },
  } = useFlow();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const selectedNodeEdges = useMemo(
    () => edges.filter((edge) => edge.source === selectedNode || edge.target === selectedNode),
    [edges, selectedNode],
  );

  // Get input schema for the selected node
  const inputSchema = useMemo(() => {
    const schema = nodeSchemas[nodeData.type as NodeType];
    return z.toJSONSchema(schema.input);
  }, [nodeData.type]);

  // Get all input properties from the schema
  const allInputs = useMemo(() => {
    if (inputSchema.properties === undefined) {
      return [];
    }
    return Object.entries(inputSchema.properties);
  }, [inputSchema.properties]);

  // Get available inputs (no edges and not in configuration)

  const availableConfigurationInputs = useMemo(() => {
    return allInputs.filter(([propName]) => {
      // Check if there's an edge
      const hasEdge = selectedNodeEdges.some(
        (edge) => edge.target === selectedNode && edge.targetHandle === propName,
      );
      return !hasEdge;
    });
  }, [allInputs, selectedNodeEdges, selectedNode]);

  const availableInputs = useMemo(() => {
    return availableConfigurationInputs.filter(([propName]) => {
      if (
        nodeData.data.configuration !== null &&
        nodeData.data.configuration !== undefined &&
        typeof nodeData.data.configuration === 'object'
      ) {
        return !Object.keys(nodeData.data.configuration as Record<string, unknown>).includes(
          propName,
        );
      }
      return true;
    });
  }, [nodeData.data.configuration, availableConfigurationInputs]);

  // Get configured inputs
  const configuredInputs = useMemo(() => {
    if (
      nodeData.data.configuration === null ||
      nodeData.data.configuration === undefined ||
      typeof nodeData.data.configuration !== 'object'
    ) {
      return [];
    }
    return Object.entries(nodeData.data.configuration as Record<string, unknown>);
  }, [nodeData.data.configuration]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Configuration</h3>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setIsDialogOpen(true);
          }}
        >
          <Settings className="mr-1 h-3 w-3" />
          Set Config
        </Button>
      </div>

      <div className="space-y-3 border p-3">
        {configuredInputs.length > 0 ? (
          <div>
            <p className="text-muted-foreground mb-2 text-xs font-semibold">
              Configured Properties:
            </p>
            <div className="space-y-1">
              {configuredInputs.map(([propName, value]) => (
                <div key={propName} className="bg-muted/50 rounded p-2 text-xs">
                  <span className="font-mono font-semibold">{propName}:</span>{' '}
                  <span className="text-muted-foreground font-mono">{JSON.stringify(value)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Available Inputs */}
        {availableInputs.length > 0 ? (
          <div>
            <p className="text-muted-foreground mb-2 text-xs font-semibold">
              Available to Configure:
            </p>
            <ul className="space-y-1 text-xs">
              {availableInputs.map(([propName]) => (
                <li key={propName} className="flex items-center gap-2">
                  <span className="font-mono font-medium">{propName}</span>
                  <span className="text-muted-foreground">(needs configuration)</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {availableInputs.length === 0 && configuredInputs.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            All inputs are either connected or configured
          </p>
        ) : null}
      </div>

      <JsonConfigurationDialog
        availableInputs={availableConfigurationInputs}
        nodeData={nodeData}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
      />
    </div>
  );
};
