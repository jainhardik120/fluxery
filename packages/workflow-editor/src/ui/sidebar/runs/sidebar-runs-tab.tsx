import { useEffect, useEffectEvent, useMemo } from 'react';

import { Badge } from '@hardik-jain/ui/components/badge';
import { ScrollArea } from '@hardik-jain/ui/components/scroll-area';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

import {
  getRunStatusVariant,
  getWorkflowDataOutputId,
  hasRunningOrQueuedRuns,
  parseWorkflowData,
  RUN_POLL_INTERVAL,
  RUNS_DATE_FORMAT,
  RUNS_POLL_INTERVAL,
  RUNS_POLL_INTERVAL_LONG,
} from './sidebar-runs-tab-utils';

import type { WorkflowRun } from '../../../types';

import { FunctionRunStatus } from '../../../inngest-graphql/graphql';
import { useFlow } from '../../flow-context';
import { useSidebar } from '../sidebar-context';

type RunsDataConfig = Pick<
  ReturnType<typeof useFlow>,
  | 'workflowId'
  | 'selectedRunId'
  | 'runPollingEnabled'
  | 'getRuns'
  | 'getRunDetails'
  | 'getTraceResult'
  | 'setWorkflowRuns'
  | 'setRunData'
  | 'setDummyWorkflowData'
  | 'setUseDummyWorkflow'
>;

const useRunsData = ({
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
}: RunsDataConfig) => {
  const { data: workflowRuns } = useQuery({
    queryKey: ['runs', workflowId],
    queryFn: () =>
      getRuns({
        startTime: new Date(0),
        workflowId,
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

  const workflowDataOutputId = useMemo(() => getWorkflowDataOutputId(runData), [runData]);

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

const RunsList = ({
  workflowRuns,
  onRunSelect,
}: {
  workflowRuns: WorkflowRun[];
  onRunSelect: (runId: string) => void;
}) => {
  if (workflowRuns.length === 0) {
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
                onRunSelect(run.id as string);
              }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-start">
                  <Badge variant={getRunStatusVariant(run.status)}>{run.status}</Badge>
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  {queuedAt !== null && (
                    <div className="flex justify-between">
                      <span>Queued:</span>
                      <span>{format(queuedAt, RUNS_DATE_FORMAT)}</span>
                    </div>
                  )}
                  {startedAt !== null && (
                    <div className="flex justify-between">
                      <span>Started:</span>
                      <span>{format(startedAt, RUNS_DATE_FORMAT)}</span>
                    </div>
                  )}
                  {endedAt !== null && (
                    <div className="flex justify-between">
                      <span>Ended:</span>
                      <span>{format(endedAt, RUNS_DATE_FORMAT)}</span>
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

export const SidebarRunsTab = () => {
  const { workflowRuns, setRunId } = useFlow();

  return <RunsList workflowRuns={workflowRuns ?? []} onRunSelect={setRunId} />;
};

const useRunsAutoSwitch = () => {
  const { setTab } = useSidebar();
  const flow = useFlow();
  const { selectedRunId } = flow;

  useRunsData({
    workflowId: flow.workflowId,
    selectedRunId: flow.selectedRunId,
    runPollingEnabled: flow.runPollingEnabled,
    getRuns: flow.getRuns,
    getRunDetails: flow.getRunDetails,
    getTraceResult: flow.getTraceResult,
    setWorkflowRuns: flow.setWorkflowRuns,
    setRunData: flow.setRunData,
    setDummyWorkflowData: flow.setDummyWorkflowData,
    setUseDummyWorkflow: flow.setUseDummyWorkflow,
  });

  const setTabEffect = useEffectEvent(() => {
    setTab('runs');
  });

  useEffect(() => {
    if (selectedRunId !== undefined) {
      setTabEffect();
    }
  }, [selectedRunId]);
};

const RunsTrigger = ({ isRunning }: { isRunning: boolean }) => {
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

const RunsTriggerContainer = () => {
  const { workflowRuns } = useFlow();
  const isRunning = hasRunningOrQueuedRuns(workflowRuns);
  return <RunsTrigger isRunning={isRunning} />;
};

SidebarRunsTab.__sidebarTabId = 'runs';
SidebarRunsTab.__renderTrigger = () => <RunsTriggerContainer />;
SidebarRunsTab.__contentClassName = 'min-h-0';
SidebarRunsTab.__useAutoSwitch = useRunsAutoSwitch;
