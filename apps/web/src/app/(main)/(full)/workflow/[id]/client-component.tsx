'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { validateWorkflow, type WorkflowData } from '@hardik-jain/workflow-editor-core';
import {
  AutoLayoutButton,
  ExportImageButton,
  ExportJsonButton,
  GenerateWithAIButton,
  SidebarRunsTab,
} from '@hardik-jain/workflow-editor-plugins/ui';
import { FlowContextProvider } from '@hardik-jain/workflow-editor-ui';
import {
  FlowEditorContainer,
  FlowEditorCore,
  FlowEditorTopLeftPanel,
  FlowEditorTopRightPanel,
  FlowEditorSidebar,
  SidebarInfoTab,
  SidebarNodesTab,
} from '@hardik-jain/workflow-editor-ui/flow-editor';
import { useQueryClient } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { HeaderPortal } from '@/components/header-portal';
import { useThemeFromCookie } from '@/components/theme-setter';
import { useHeaderTextStore, type HeaderState } from '@/hooks/use-header-store';
import { getBaseUrl } from '@/lib/getBaseUrl';
import { api, useTRPCMutation, useTRPCQuery } from '@/server/react';
import type { RouterOutput } from '@/server/routers';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import { specialFields } from '@/workflow/nodes/special-fields';

type SaveStatus = 'Saved' | 'Unsaved' | 'Saving' | { error: string[] };
const staleTimeOpts = {
  staleTime: 100,
};
const WorkflowClientComponent = ({
  workflowId,
  flowData,
}: {
  workflowId: string;
  flowData: RouterOutput['flow']['getFlowData'];
}) => {
  const saveFlowMutation = useTRPCMutation((api) => api.flow.saveFlow.mutationOptions());
  const [runId, setRunId] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('Saved');

  const saveWorkflow = useCallback(
    async (data: WorkflowData) => {
      setSaveStatus('Saving');
      try {
        const validationResult = validateWorkflow(
          data.nodes,
          data.edges,
          nodeSchemas,
          undefined,
          nodeHandlers,
        );
        if (!validationResult.valid) {
          setSaveStatus({ error: validationResult.errors });
          return;
        }
        await saveFlowMutation.mutateAsync({
          workflowData: data,
          workflowId,
        });
        setSaveStatus('Saved');
      } catch (error) {
        setSaveStatus({ error: [(error as Error).message] });
      }
    },
    [workflowId, saveFlowMutation],
  );

  const DEBOUNCE_DELAY = 2000;
  const debouncedSave = useDebouncedCallback((data: WorkflowData) => {
    void saveWorkflow(data);
  }, DEBOUNCE_DELAY);

  const onDataChange = useCallback(
    (data: WorkflowData) => {
      setSaveStatus('Unsaved');
      debouncedSave(data);
    },
    [debouncedSave],
  );
  const { setText, ...headerState } = useHeaderTextStore();

  const setHeaderState = useEffectEvent((val: Partial<HeaderState>) => {
    setText({ ...headerState, ...val });
  });

  useEffect(() => {
    let secondaryText: string;
    if (typeof saveStatus === 'string') {
      secondaryText = saveStatus;
    } else if (saveStatus.error.length > 1) {
      secondaryText = `${saveStatus.error.length} Errors`;
    } else {
      secondaryText = `Error: ${saveStatus.error[0]}`;
    }
    setHeaderState({
      secondaryText: secondaryText,
    });
  }, [saveStatus]);

  useEffect(() => {
    setHeaderState({
      primaryText: flowData.existingWorkflow.title,
    });
  }, [flowData.existingWorkflow.title]);

  const [lastEventId, setLastEventId] = useState<string | null>(null);

  const { data: runIdData } = useTRPCQuery((api) =>
    api.flowRuns.getRunIdFromEvent.queryOptions(
      { eventId: lastEventId ?? '' },
      { enabled: lastEventId !== null && runId === undefined, refetchInterval: 100 },
    ),
  );

  useEffect(() => {
    if (
      lastEventId !== null &&
      runId !== runIdData &&
      runIdData !== undefined &&
      runIdData !== null
    ) {
      setRunId(runIdData);
    }
  }, [runIdData, lastEventId, runId]);

  const onRunClick = async () => {
    try {
      const res = await fetch('/api/workflow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: workflowId }),
      });
      const resJson = (await res.json()) as { eventId: string; error?: string };
      if (!res.ok) {
        const body = resJson as { error?: string };
        throw new Error(body.error ?? 'Failed to run workflow');
      }
      setLastEventId(resJson.eventId);
      toast.success('Workflow run successfully');
    } catch (error) {
      toast.error(`${(error as Error).message}`);
    }
  };
  const theme = useThemeFromCookie();
  const apiUtils = api.useUtils();
  const memoizedNodeSchemas = useMemo(() => nodeSchemas, []);
  const memoizedNodeHandlers = useMemo(() => nodeHandlers, []);
  const queryClient = useQueryClient();

  const getNodeRunDetails = useCallback(
    (opts: { runId: string; nodeId: string }) => {
      return apiUtils.flowRuns.getNodeRunDetails.fetch(opts, staleTimeOpts);
    },
    [apiUtils.flowRuns.getNodeRunDetails],
  );
  const getRunDetails = useCallback(
    async (opts: { runId: string }) => {
      const run = await apiUtils.flowRuns.getRun.fetch(opts, staleTimeOpts);
      if (run === undefined || run === null) {
        throw new Error(`Run ${opts.runId} not found`);
      }
      return run;
    },
    [apiUtils.flowRuns.getRun],
  );
  const getRuns = useCallback(
    (opts: { startTime: Date; workflowId: string }) => {
      return apiUtils.flowRuns.getRuns.fetch(opts, staleTimeOpts);
    },
    [apiUtils.flowRuns.getRuns],
  );
  const getTraceResult = useCallback(
    (opts: { outputId: string }) => {
      return apiUtils.flowRuns.getTraceResult.fetch(opts, staleTimeOpts);
    },
    [apiUtils.flowRuns.getTraceResult],
  );
  const onRunSelect = useCallback((value: string | undefined) => {
    setLastEventId(null);
    setRunId(value);
  }, []);
  return (
    <>
      <HeaderPortal>
        <Button variant="default" onClick={onRunClick}>
          <Play className="mr-2 size-4" />
          Run
        </Button>
      </HeaderPortal>
      <FlowContextProvider
        initialData={flowData.workflowChart ?? { nodes: [], edges: [] }}
        nodeHandlers={memoizedNodeHandlers}
        nodeSchemas={memoizedNodeSchemas}
        pluginContext={{
          baseUrl: getBaseUrl(),
          endpoint: '/api/plugins',
        }}
        queryClient={queryClient}
        specialFields={specialFields}
        theme={theme}
        onDataChange={onDataChange}
      >
        <FlowEditorContainer>
          <FlowEditorCore>
            <FlowEditorTopLeftPanel>
              <AutoLayoutButton />
              <ExportImageButton workflowId={workflowId} />
              <ExportJsonButton workflowId={workflowId} />
            </FlowEditorTopLeftPanel>
            <FlowEditorTopRightPanel>
              {runId !== undefined && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setLastEventId(null);
                    setRunId(undefined);
                  }}
                >
                  Exit Run View
                </Button>
              )}
            </FlowEditorTopRightPanel>
          </FlowEditorCore>
          <FlowEditorSidebar>
            <SidebarNodesTab Footer={<GenerateWithAIButton apiRoute="/api/ai" />} />
            <SidebarInfoTab />
            <SidebarRunsTab
              getNodeRunDetails={getNodeRunDetails}
              getRunDetails={getRunDetails}
              getRuns={getRuns}
              getTraceResult={getTraceResult}
              runPollingEnabled={false}
              selectedRunId={runId}
              setRunId={onRunSelect}
              workflowId={workflowId}
            />
          </FlowEditorSidebar>
        </FlowEditorContainer>
      </FlowContextProvider>
    </>
  );
};

export default WorkflowClientComponent;
