import { useEffect, useEffectEvent } from 'react';

import { NodeConfigurationSection } from './node-configuration-section';
import { NodeInputsSection } from './node-inputs-section';
import { useSidebar } from './sidebar-context';

import { useFlow } from '../flow-context';

export const SidebarInfoTab = () => {
  const {
    selectedNode,
    flow: { nodes: flowNodes },
  } = useFlow();
  const selectedNodeData = flowNodes.find((node) => node.id === selectedNode);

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
SidebarInfoTab.__sidebarTabOrder = 1;
SidebarInfoTab.__renderTrigger = () => 'Info';
SidebarInfoTab.__contentClassName = 'space-y-4 p-4';
SidebarInfoTab.__useAutoSwitch = useInfoAutoSwitch;
