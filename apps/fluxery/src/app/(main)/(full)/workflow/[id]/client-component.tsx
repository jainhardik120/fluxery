/* eslint-disable import/max-dependencies */
'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';

import { validateWorkflow, type WorkflowData } from '@fluxery/core';
import { Button } from '@fluxery/design-system/components/button';
import { GenerateWithAIButton } from '@fluxery/plugins/ai';
import { ExportImageButton, ExportJsonButton } from '@fluxery/plugins/backup-restore';
import {
  BlocksProvider,
  SidebarBlockInfoTab,
  SidebarBlocksTab,
  useBlocks,
} from '@fluxery/plugins/blocks';
import { AutoLayoutButton } from '@fluxery/plugins/layout';
import { RunsCanvasProvider, SidebarRunsTab } from '@fluxery/plugins/runs';
import { WorkflowRunButton } from '@fluxery/plugins/triggers';
import { FluxeryProvider } from '@fluxery/ui';
import {
  FluxeryContainer,
  FluxeryCore,
  FluxeryTopLeftPanel,
  FluxeryTopRightPanel,
  FluxerySidebar,
  SidebarInfoTab,
  SidebarNodesTab,
} from '@fluxery/ui/fluxery';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { HeaderPortal } from '@/components/header-portal';
import { useThemeFromCookie } from '@/components/theme-setter';
import type { WorkflowId } from '@/db/schema';
import { useHeaderTextStore, type HeaderState } from '@/hooks/use-header-store';
import { getBaseUrl } from '@/lib/getBaseUrl';
import { useTRPCMutation, useTRPCQuery } from '@/server/react';
import type { RouterOutput } from '@/server/routers';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import { specialFields } from '@/workflow/nodes/special-fields';

import '@fluxery/plugins/styles.css';

type SaveStatus = 'Saved' | 'Unsaved' | 'Saving' | { error: string[] };

const BlockScopeExitButton = () => {
  const blocks = useBlocks();

  if (blocks.scopedBlockId === null) {
    return null;
  }

  return (
    <Button variant="outline" onClick={blocks.exitScope}>
      Exit Block Scope
    </Button>
  );
};

const WorkflowClientComponent = ({
  workflowId,
  flowData,
}: {
  workflowId: string;
  flowData: RouterOutput['flow']['getFlowData'];
}) => {
  const getUploadUrlMutation = useTRPCMutation((api) => api.flow.getUploadUrl.mutationOptions());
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
        const { uploadUrl } = await getUploadUrlMutation.mutateAsync({ workflowId });
        const response = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          throw new Error('Failed to upload workflow data');
        }
        setSaveStatus('Saved');
      } catch (error) {
        setSaveStatus({ error: [(error as Error).message] });
      }
    },
    [workflowId, getUploadUrlMutation],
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

  const theme = useThemeFromCookie();
  const pluginContext = useMemo(
    () => ({
      baseUrl: getBaseUrl(),
      endpoint: '/api/plugins',
    }),
    [],
  );
  const triggerContext = useMemo(
    () => ({
      workflowId: workflowId as WorkflowId,
    }),
    [workflowId],
  );
  const queryClient = useQueryClient();
  const onRunSelect = useCallback((value: string | undefined) => {
    setLastEventId(null);
    setRunId(value);
  }, []);
  return (
    <>
      <HeaderPortal>
        <WorkflowRunButton
          pluginContext={pluginContext}
          triggerContext={triggerContext}
          variant="default"
          onRunError={(error) => {
            toast.error(error.message);
          }}
          onRunSuccess={(eventId) => {
            setRunId(undefined);
            setLastEventId(eventId);
            toast.success('Workflow run successfully');
          }}
        />
      </HeaderPortal>
      <FluxeryProvider
        extras={{ workflowId: workflowId }}
        initialData={flowData.workflowChart ?? { nodes: [], edges: [] }}
        nodeHandlers={nodeHandlers}
        nodeSchemas={nodeSchemas}
        pluginContext={pluginContext}
        queryClient={queryClient}
        specialFields={specialFields}
        theme={theme}
        onDataChange={onDataChange}
      >
        <BlocksProvider>
          <RunsCanvasProvider selectedRunId={runId}>
            <FluxeryContainer>
              <FluxeryCore>
                <FluxeryTopLeftPanel>
                  <AutoLayoutButton />
                  <ExportImageButton fileName={`workflow-${workflowId}`} />
                  <ExportJsonButton fileName={`workflow-${workflowId}`} />
                </FluxeryTopLeftPanel>
                <FluxeryTopRightPanel>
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
                  <BlockScopeExitButton />
                </FluxeryTopRightPanel>
              </FluxeryCore>
              <FluxerySidebar>
                <SidebarNodesTab Footer={<GenerateWithAIButton apiRoute="/api/plugins/ai" />} />
                <InfoTab />
                <SidebarBlocksTab />
                <SidebarRunsTab
                  celQuery={`event.data.workflowId == "${workflowId}"`}
                  runPollingEnabled
                  selectedRunId={runId}
                  setRunId={onRunSelect}
                />
              </FluxerySidebar>
            </FluxeryContainer>
          </RunsCanvasProvider>
        </BlocksProvider>
      </FluxeryProvider>
    </>
  );
};

const InfoTab = () => {
  const blocks = useBlocks();
  const showBlockInfoTab = blocks.scopedBlockId === null && blocks.selectedBlockId !== null;

  if (showBlockInfoTab) {
    return <SidebarBlockInfoTab />;
  }
  return <SidebarInfoTab />;
};

export default WorkflowClientComponent;
