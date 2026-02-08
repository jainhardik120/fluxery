'use client';

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import { FunctionRunStatus, validateWorkflow, type WorkflowData } from '@workflow-editor';
import { FlowContextProvider } from '@workflow-editor/ui';
import { Button } from '@workspace/ui/components/button';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { ReactFlowProvider } from '@xyflow/react';
import { Play } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useQueryStates } from 'nuqs';
import { parseAsString } from 'nuqs/server';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { HeaderPortal } from '@/components/header-portal';
import { useHeaderTextStore, type HeaderState } from '@/hooks/use-header-store';
import { api, useTRPCMutation, useTRPCQuery } from '@/server/react';
import type { RouterOutput } from '@/server/routers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import { specialFields } from '@/workflow/nodes/special-fields';

const FlowEditor = dynamic(() => import('@workflow-editor/ui').then((mod) => mod.FlowEditor), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});
type SaveStatus = 'Saved' | 'Unsaved' | 'Saving' | { error: string[] };

const RUNS_POLL_INTERVAL = 2000;
const RUN_POLL_WAIT = 500;
const RUNS_POLL_INTERVAL_LONG = 5000;
const RUN_POLL_INTERVAL = 400;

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
          data.state.data?.find((run) => run.status === FunctionRunStatus.Running) !== undefined
            ? RUNS_POLL_INTERVAL
            : RUNS_POLL_INTERVAL_LONG,
      },
    ),
  );
  const setRunId = useEffectEvent((runId: string | null) => {
    void setParams({ ...params, runId }, { shallow: false });
  });

  useEffect(() => {
    if (shouldOpenNextRun.current && workflowRuns !== undefined) {
      shouldOpenNextRun.current = false;
      const foundRunId = workflowRuns.find((run) => run.status === FunctionRunStatus.Running)?.id;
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
        const validationResult = validateWorkflow(data.nodes, data.edges, nodeSchemas);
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
  const { resolvedTheme } = useTheme();
  const apiUtils = api.useUtils();
  const memoizedNodeSchemas = useMemo(() => nodeSchemas, []);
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
          getNodeRunDetails={async (runId, nodeId) => {
            return apiUtils.flowRuns.getNodeRunDetails.fetch(
              { runId, nodeId },
              { staleTime: 2000 },
            );
          }}
          initialData={flowData.workflowChart ?? { nodes: [], edges: [] }}
          nodeSchemas={memoizedNodeSchemas}
          runData={runData}
          specialFields={specialFields}
          workflowId={workflowId}
          workflowRuns={workflowRuns}
          onDataChange={onDataChange}
        >
          <FlowEditor theme={(resolvedTheme ?? 'system') as 'light' | 'dark' | 'system'} />
        </FlowContextProvider>
      </ReactFlowProvider>
    </>
  );
};

export default WorkflowClientComponent;
