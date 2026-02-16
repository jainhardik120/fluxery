import { useEffect, useEffectEvent, useMemo } from 'react';

import { Badge } from '@hardik-jain/ui/components/badge';
import { ScrollArea } from '@hardik-jain/ui/components/scroll-area';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

import type { WorkflowData } from '../../../types';

import { FunctionRunStatus } from '../../../inngest-graphql/graphql';
import { useFlow } from '../../flow-context';
import { useSidebar } from '../sidebar-context';

const dateFormat = 'MMM d, h:mm:ss a';
const RUNS_POLL_INTERVAL = 2000;
const RUNS_POLL_INTERVAL_LONG = 5000;
const RUN_POLL_INTERVAL = 400;

const getStatusVariant = (status: FunctionRunStatus) => {
  switch (status) {
    case FunctionRunStatus.Completed:
      return 'default';
    case FunctionRunStatus.Failed:
    case FunctionRunStatus.Cancelled:
      return 'destructive';
    case FunctionRunStatus.Running:
      return 'secondary';
    case FunctionRunStatus.Queued:
      return 'outline';
  }
};

const parseWorkflowData = (rawWorkflowData: string | undefined) => {
  if (rawWorkflowData === undefined) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(rawWorkflowData) as unknown;
    if (typeof parsed === 'object' && parsed !== null && 'nodes' in parsed && 'edges' in parsed) {
      return parsed as WorkflowData;
    }
    return undefined;
  } catch {
    return undefined;
  }
};

const useRunsData = () => {
  const {
    workflowId,
    selectedRunId,
    runPollingEnabled,
    getRuns,
    getRunDetails,
    getTraceResult,
    setWorkflowRuns,
    setRunData,
    setDummyWorkflowData,
    setUseDummyWorkflow,
  } = useFlow();

  const { data: workflowRuns } = useQuery({
    queryKey: ['runs', workflowId],
    queryFn: () =>
      getRuns({
        startTime: new Date(0),
        workflowId: workflowId,
      }),
    refetchInterval: (data): number | false => {
      const hasRunningRun =
        data.state.data?.find((run) => run.status === FunctionRunStatus.Running) !== undefined;
      if (hasRunningRun) {
        return RUNS_POLL_INTERVAL;
      }
      if (runPollingEnabled === true) {
        return RUNS_POLL_INTERVAL_LONG;
      }
      return false;
    },
  });

  useEffect(() => {
    setWorkflowRuns(workflowRuns);
  }, [workflowRuns, setWorkflowRuns]);

  const { data: runData } = useQuery({
    queryKey: ['runDetails', selectedRunId],
    queryFn: () => getRunDetails({ runId: selectedRunId ?? '' }),
    enabled: selectedRunId !== undefined,
    refetchInterval: (data) =>
      data.state.data?.status === FunctionRunStatus.Running ||
      data.state.data?.status === FunctionRunStatus.Queued
        ? RUN_POLL_INTERVAL
        : false,
  });

  useEffect(() => {
    setRunData(runData);
  }, [runData, setRunData]);

  const workflowDataOutputId = useMemo(
    () =>
      runData?.trace?.childrenSpans.find((span) => span.name === 'get-workflow')?.outputID ?? null,
    [runData],
  );

  const { data: rawWorkflowData } = useQuery({
    queryKey: ['workflowData', workflowDataOutputId],
    queryFn: () => {
      if (workflowDataOutputId === null) {
        return undefined;
      }
      return getTraceResult({ outputId: workflowDataOutputId });
    },
    enabled: workflowDataOutputId !== null,
    refetchInterval: (data) => (data.state.data === '' ? RUN_POLL_INTERVAL : false),
  });

  const parsedWorkflowData = useMemo(() => parseWorkflowData(rawWorkflowData), [rawWorkflowData]);

  useEffect(() => {
    if (selectedRunId === undefined) {
      setRunData(undefined);
      setDummyWorkflowData(undefined);
      setUseDummyWorkflow(false);
      return;
    }
    setRunData(undefined);
    setDummyWorkflowData(undefined);
    setUseDummyWorkflow(false);
  }, [selectedRunId, setRunData, setDummyWorkflowData, setUseDummyWorkflow]);

  useEffect(() => {
    if (selectedRunId === undefined || parsedWorkflowData === undefined) {
      return;
    }
    setDummyWorkflowData(parsedWorkflowData);
    setUseDummyWorkflow(true);
  }, [selectedRunId, parsedWorkflowData, setDummyWorkflowData, setUseDummyWorkflow]);
};

export const SidebarRunsTab = () => {
  const { workflowRuns, setRunId } = useFlow();
  if (workflowRuns === undefined || workflowRuns.length === 0) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center p-4 text-center text-sm">
        No workflow runs yet
      </div>
    );
  }

  return (
    <ScrollArea className="h-full w-full px-4 pt-4">
      <div className="space-y-2">
        {workflowRuns.map((run) => {
          const { queuedAt, startedAt, endedAt } = run;

          return (
            <button
              key={run.id as string}
              className="border-border bg-card hover:bg-accent/50 w-full border p-3 transition-colors"
              onClick={() => {
                setRunId(run.id as string);
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-start">
                  <Badge variant={getStatusVariant(run.status)}>{run.status}</Badge>
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  {queuedAt !== null && (
                    <div className="flex justify-between">
                      <span>Queued:</span>
                      <span>{format(queuedAt, dateFormat)}</span>
                    </div>
                  )}
                  {startedAt !== null && (
                    <div className="flex justify-between">
                      <span>Started:</span>
                      <span>{format(startedAt, dateFormat)}</span>
                    </div>
                  )}
                  {endedAt !== null && (
                    <div className="flex justify-between">
                      <span>Ended:</span>
                      <span>{format(endedAt, dateFormat)}</span>
                    </div>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
};

const useRunsAutoSwitch = () => {
  useRunsData();
  const { setTab } = useSidebar();
  const { selectedRunId } = useFlow();

  const setTabEffect = useEffectEvent(() => {
    setTab('runs');
  });

  useEffect(() => {
    if (selectedRunId !== undefined) {
      setTabEffect();
    }
  }, [selectedRunId]);
};

const RunsTrigger = () => {
  const { workflowRuns } = useFlow();
  const isRunning =
    workflowRuns?.some(
      (run) => run.status === FunctionRunStatus.Running || run.status === FunctionRunStatus.Queued,
    ) ?? false;

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center">
      <div />
      <span className="justify-self-center">Runs</span>
      {isRunning ? (
        <div className="bg-primary ml-2 h-2 w-2 animate-[pulse_0.7s_infinite] rounded-full" />
      ) : null}
    </div>
  );
};

SidebarRunsTab.__sidebarTabId = 'runs';
SidebarRunsTab.__renderTrigger = () => <RunsTrigger />;
SidebarRunsTab.__contentClassName = 'min-h-0';
SidebarRunsTab.__useAutoSwitch = useRunsAutoSwitch;
