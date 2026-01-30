import { useEffect, useEffectEvent, useState } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { NodeInfoTab, NodesTab, RunsTab } from './sidebar-tabs';

import { useFlow } from '../flow-context';

type SidebarTab = 'nodes' | 'info' | 'runs';

const Sidebar = () => {
  const {
    selectedNode,
    flow: { nodes: flowNodes },
  } = useFlow();
  const selectedNodeData = flowNodes.find((node) => node.id === selectedNode);

  const [tab, setTab] = useState<SidebarTab>('nodes');

  const setTabEffect = useEffectEvent((tab: SidebarTab) => {
    setTab(tab);
  });

  useEffect(() => {
    if (selectedNode !== null) {
      setTabEffect('info');
    } else {
      setTabEffect('nodes');
    }
  }, [selectedNode]);

  return (
    <div className="flex h-full w-full flex-col gap-2 py-4">
      <Tabs
        className="h-full w-full"
        defaultValue="nodes"
        value={tab}
        onValueChange={(e) => {
          setTab(e as SidebarTab);
        }}
      >
        <div className="w-full px-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="nodes">Nodes</TabsTrigger>
            <TabsTrigger value="info">Info</TabsTrigger>
            <TabsTrigger value="runs">Runs</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent className="h-full" value="nodes">
          <NodesTab />
        </TabsContent>

        <TabsContent className="space-y-4 p-4" value="info">
          <NodeInfoTab selectedNodeData={selectedNodeData} />
        </TabsContent>

        <TabsContent className="h-full" value="runs">
          <RunsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Sidebar;
