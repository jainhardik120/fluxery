'use client';

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import { Button } from '@workspace/ui/components/button';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { ReactFlowProvider } from '@xyflow/react';
import { Play } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { parseAsString } from 'nuqs/server';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { HeaderPortal } from '@/components/header-portal';
import { useHeaderTextStore, type HeaderState } from '@/hooks/use-header-store';
import { FunctionRunStatus } from '@/lib/graphql/graphql';
import { useTRPCMutation, useTRPCQuery } from '@/server/react';
import type { RouterOutput } from '@/server/routers';
import { validateWorkflow } from '@/workflow/core/validation/workflow-validator';
import { FlowContextProvider } from '@/workflow/editor/flow-context';
import type { WorkflowData } from '@/workflow/types';

const FlowEditor = dynamic(() => import('@/workflow/editor/flow-editor'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});
type SaveStatus = 'Saved' | 'Unsaved' | 'Saving' | { error: string[] };

const RUN_POLL_INTERVAL = 400;
const RUN_POLL_WAIT = 500;
const RUN_POLL_INTERVAL_LONG = 5000;

const WorkflowClientComponent = ({
  workflowId,
  flowData,
}: {
  workflowId: string;
  flowData: RouterOutput['flow']['getFlowData'];
}) => {
  const [params, setParams] = useQueryStates({ runId: parseAsString }, { shallow: false });
  const { runId } = params;
  const getUploadUrlMutation = useTRPCMutation((api) => api.flow.getUploadUrl.mutationOptions());
  const shouldOpenNextRun = useRef(false);
  const { data: workflowRuns, refetch: refetchRuns } = useTRPCQuery((api) =>
    api.flowRuns.getRuns.queryOptions(
      {
        startTime: new Date(0),
        workflowId: workflowId,
      },
      {
        refetchInterval: (data) =>
          data.state.data?.edges.find((run) => run.node.status === 'RUNNING') !== undefined
            ? RUN_POLL_INTERVAL
            : RUN_POLL_INTERVAL_LONG,
      },
    ),
  );
  const setRunId = useEffectEvent((runId: string | null) => {
    void setParams({ ...params, runId }, { shallow: false });
  });

  useEffect(() => {
    if (shouldOpenNextRun.current && workflowRuns !== undefined) {
      shouldOpenNextRun.current = false;
      const foundRunId = workflowRuns.edges.find((run) => run.node.status === 'RUNNING')?.node
        .id as string | undefined;
      if (foundRunId !== undefined && foundRunId !== '') {
        setRunId(foundRunId);
      }
    }
  }, [workflowRuns]);

  const { data: runData } = useTRPCQuery((trpc) =>
    trpc.flowRuns.getRun.queryOptions(
      {
        runId: runId ?? '',
      },
      {
        enabled: runId !== null,
        refetchInterval: (data) =>
          data.state.data?.status === FunctionRunStatus.Running ||
          data.state.data?.status === FunctionRunStatus.Queued
            ? RUN_POLL_INTERVAL
            : false,
      },
    ),
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('Saved');

  const saveToS3 = useCallback(
    async (data: WorkflowData) => {
      setSaveStatus('Saving');
      try {
        const validationResult = validateWorkflow(data.nodes, data.edges);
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
    void saveToS3(data);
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
    let secondaryText: string = '';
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

  const onRunClick = async () => {
    try {
      const res = await fetch('/api/workflow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: workflowId }),
      });
      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        throw new Error(body.error ?? 'Failed to run workflow');
      }
      toast.success('Workflow run successfully');
      await new Promise((resolve) => setTimeout(resolve, RUN_POLL_WAIT));
      shouldOpenNextRun.current = true;
      await refetchRuns();
    } catch (error) {
      toast.error(`${(error as Error).message}`);
    }
  };

  return (
    <>
      <HeaderPortal>
        <Button variant="default" onClick={onRunClick}>
          <Play className="mr-2 size-4" />
          Run
        </Button>
      </HeaderPortal>
      <ReactFlowProvider>
        <FlowContextProvider
          initialData={flowData.workflowChart ?? { nodes: [], edges: [] }}
          runData={runData}
          workflowId={workflowId}
          workflowRuns={workflowRuns?.edges ?? []}
          onDataChange={onDataChange}
        >
          <FlowEditor />
        </FlowContextProvider>
      </ReactFlowProvider>
    </>
  );
};

export default WorkflowClientComponent;
