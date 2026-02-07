import { useEffect, useEffectEvent, useState } from 'react';

import { FunctionRunStatus } from '@workflow-editor/graphql/graphql';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@workspace/ui/components/tabs';

import { NodeInfoTab } from './node-info-tab';
import { NodesTab } from './nodes-tab';
import { RunsTab } from './runs-tab';

import { useFlow } from '../flow-context';

type SidebarTab = 'nodes' | 'info' | 'runs';

const Sidebar = () => {
  const {
    selectedNode,
    flow: { nodes: flowNodes },
    selectedRunId,
  } = useFlow();
  const selectedNodeData = flowNodes.find((node) => node.id === selectedNode);

  const [tab, setTab] = useState<SidebarTab>('nodes');
  const { workflowRuns } = useFlow();
  const isRunning =
    workflowRuns?.some(
      (run) => run.status === FunctionRunStatus.Running || run.status === FunctionRunStatus.Queued,
    ) ?? false;
  const setTabEffect = useEffectEvent((tab: SidebarTab) => {
    setTab(tab);
  });

  useEffect(() => {
    if (selectedNode !== null) {
      setTabEffect('info');
    } else if (selectedRunId !== undefined) {
      setTabEffect('runs');
    } else {
      setTabEffect('nodes');
    }
  }, [selectedNode, selectedRunId]);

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
            <TabsTrigger value="runs">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                <div />
                <span className="justify-self-center">Runs</span>
                {isRunning ? (
                  <div className="bg-primary ml-2 h-2 w-2 animate-[pulse_0.7s_infinite] rounded-full" />
                ) : null}
              </div>
            </TabsTrigger>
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
