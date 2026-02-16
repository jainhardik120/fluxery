import { useCallback, useEffect, useEffectEvent, useMemo } from 'react';

import { ConfigurationSection } from './configuration-section';
import { HandlerConfigurationSection } from './handler-configuration-section';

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

  const handlerConfigurationKey = useMemo(() => {
    return `${selectedNodeData?.id}:${JSON.stringify(selectedNodeData?.data.configuration ?? {})}:${configurationFields
      .map((field) => field.key)
      .join('|')}`;
  }, [configurationFields, selectedNodeData?.data.configuration, selectedNodeData?.id]);

  if (selectedNodeData === undefined) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center text-sm">
        Select a node to view details
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {configurationFields.length > 0 ? (
        <HandlerConfigurationSection
          key={handlerConfigurationKey}
          fields={configurationFields}
          nodeData={selectedNodeData}
          specialFields={specialFields}
          onNodesChange={onNodesChange}
        />
      ) : null}
      <ConfigurationSection
        allInputs={nodeSchemaState.allInputs}
        nodeData={selectedNodeData}
        nodeEdges={nodeSchemaState.nodeEdges}
        specialFields={specialFields}
        onDeleteEdge={deleteEdge}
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
