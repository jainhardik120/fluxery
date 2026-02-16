import { useCallback, useEffect, useEffectEvent, useMemo } from 'react';

import { NodeConfigurationSection } from './node-configuration-section';
import { NodeInputsSection } from './node-inputs-section';

import { useFlow } from '../../flow-context';
import { useSidebar } from '../sidebar-context';
import { useNodeSchemaData } from '../use-node-schema';

export const SidebarInfoTab = () => {
  const {
    selectedNode,
    setEdges,
    nodeRuntime,
    specialFields,
    flow: { nodes: flowNodes, edges: flowEdges, onNodesChange },
  } = useFlow();
  const selectedNodeData = useMemo(() => {
    return flowNodes.find((node) => node.id === selectedNode);
  }, [flowNodes, selectedNode]);
  const nodeSchemaState = useNodeSchemaData({
    id: selectedNode,
    edges: flowEdges,
    nodeRuntime,
    nodes: flowNodes,
  });

  const deleteEdge = useCallback(
    (edgeId: string) => {
      setEdges((edges) => edges.filter((edge) => edge.id !== edgeId));
    },
    [setEdges],
  );

  if (selectedNodeData === undefined) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center text-sm">
        Select a node to view details
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <NodeInputsSection
        inputsViaEdges={nodeSchemaState.inputsViaEdges}
        selectedNode={nodeSchemaState.selectedNode}
        selectedNodeEdges={nodeSchemaState.nodeEdges}
        onDeleteEdge={deleteEdge}
      />
      <NodeConfigurationSection
        availableConfigurationInputs={nodeSchemaState.inputsNotViaEdges}
        nodeData={selectedNodeData}
        resolvedNodeSchema={nodeSchemaState.resolvedNodeSchema}
        specialFields={specialFields}
        onNodesChange={onNodesChange}
      />
    </div>
  );
};

const useInfoAutoSwitch = () => {
  const { setTab } = useSidebar();
  const { selectedNode } = useFlow();

  const setTabEffect = useEffectEvent(() => {
    setTab('info');
  });

  useEffect(() => {
    if (selectedNode !== null) {
      setTabEffect();
    }
  }, [selectedNode]);
};

SidebarInfoTab.__sidebarTabId = 'info';
SidebarInfoTab.__renderTrigger = () => 'Info';
SidebarInfoTab.__contentClassName = 'space-y-4 p-4';
SidebarInfoTab.__useAutoSwitch = useInfoAutoSwitch;
