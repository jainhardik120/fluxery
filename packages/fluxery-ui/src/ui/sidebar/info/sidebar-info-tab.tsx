import { useCallback, useEffect, useEffectEvent, useMemo } from 'react';

import { ScrollArea } from '@fluxery/design-system/components/scroll-area';

import { ConfigurationSection } from './configuration-section';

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
  const configurationFields = useMemo(() => {
    return nodeSchemaState.resolvedNodeSchema?.configurationFields ?? [];
  }, [nodeSchemaState.resolvedNodeSchema?.configurationFields]);

  if (selectedNodeData === undefined) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center text-sm">
        Select a node to view details
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col gap-4 px-4 pt-4">
      <ScrollArea className="h-full min-h-0">
        <ConfigurationSection
          allInputs={nodeSchemaState.allInputs}
          configurationFields={configurationFields}
          nodeData={selectedNodeData}
          nodeEdges={nodeSchemaState.nodeEdges}
          specialFields={specialFields}
          onDeleteEdge={deleteEdge}
          onNodesChange={onNodesChange}
        />
      </ScrollArea>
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
SidebarInfoTab.__contentClassName = 'min-h-0 h-full';
SidebarInfoTab.__useAutoSwitch = useInfoAutoSwitch;
