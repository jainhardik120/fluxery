import { NodeConfigurationSection } from './node-configuration-section';
import { NodeInputsSection } from './node-inputs-section';

import type { Node } from '@workflow-editor/types';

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
