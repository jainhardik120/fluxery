import { useState } from 'react';

import { Button } from '@workspace/ui/components/button';
import { Settings } from 'lucide-react';

import { ConfigurationDialog } from './configuration-dialog';

import type { Node } from '@workflow-editor/types';

import { useNodeSchema } from '../use-node-schema';

export const NodeConfigurationSection = ({ nodeData }: { nodeData: Node }) => {
  const {
    inputsViaConfiguration: configuredInputs,
    inputsAvailableForConfiguration: availableInputs,
    inputsNotViaEdges: availableConfigurationInputs,
  } = useNodeSchema(nodeData);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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

      <ConfigurationDialog
        availableInputs={availableConfigurationInputs}
        nodeData={nodeData}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
      />
    </div>
  );
};
