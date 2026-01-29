import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { NodeInfoTab, NodesTab } from './sidebar-tabs';

import { useFlow } from '../flow-context';

const Sidebar = () => {
  const { selectedNode, nodes: flowNodes } = useFlow();

  const selectedNodeData = flowNodes.find((node) => node.id === selectedNode);

  return (
    <div className="flex h-full w-full flex-col gap-2 py-4">
      <Tabs className="h-full w-full" defaultValue="nodes">
        <div className="w-full px-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="nodes">Nodes</TabsTrigger>
            <TabsTrigger value="info">Info</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent className="h-full" value="nodes">
          <NodesTab />
        </TabsContent>

        <TabsContent className="space-y-4 p-4" value="info">
          <NodeInfoTab selectedNodeData={selectedNodeData} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Sidebar;
