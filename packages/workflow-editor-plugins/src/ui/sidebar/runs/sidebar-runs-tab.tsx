import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from 'react';

import { Badge } from '@hardik-jain/ui/components/badge';
import { ScrollArea } from '@hardik-jain/ui/components/scroll-area';
import { FunctionRunStatus, getNodeRunStatus } from '@hardik-jain/workflow-editor-inngest-backend';
import { useFlow } from '@hardik-jain/workflow-editor-ui/internal/flow-context';
import { useSidebar } from '@hardik-jain/workflow-editor-ui/internal/sidebar/sidebar-context';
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

import type {
  NodeRunDetails,
  WorkflowData,
  WorkflowRun,
  WorkflowRunData,
} from '@hardik-jain/workflow-editor-core';

export type SidebarRunsTabProps = {
  selectedRunId?: string;
  runPollingEnabled?: boolean;
  setRunId: (runId: string | undefined) => void;
  getRuns: (opts: { startTime: Date; workflowId: string }) => Promise<WorkflowRun[]>;
  getRunDetails: (opts: { runId: string }) => Promise<WorkflowRunData>;
  getNodeRunDetails: (opts: { runId: string; nodeId: string }) => Promise<NodeRunDetails>;
  getTraceResult: (opts: { outputId: string }) => Promise<string>;
};

type RunsDataConfig = {
  displayedNodeIds: string[];
  selectedRunId?: string;
  setDummyWorkflowData: React.Dispatch<React.SetStateAction<WorkflowData | undefined>>;
  setUseDummyWorkflow: React.Dispatch<React.SetStateAction<boolean>>;
  setNodeRunPresentation: ReturnType<typeof useFlow>['setNodeRunPresentation'];
  clearNodeRunPresentation: ReturnType<typeof useFlow>['clearNodeRunPresentation'];
  getRunDetails: SidebarRunsTabProps['getRunDetails'];
  getNodeRunDetails: SidebarRunsTabProps['getNodeRunDetails'];
  getTraceResult: SidebarRunsTabProps['getTraceResult'];
};

const useWorkflowRuns = ({
  workflowId,
  runPollingEnabled,
  getRuns,
}: {
  workflowId: string;
  runPollingEnabled?: boolean;
  getRuns: SidebarRunsTabProps['getRuns'];
}) => {
  const { data: workflowRuns } = useQuery({
    queryKey: ['runs', workflowId],
    queryFn: () =>
      getRuns({
        startTime: new Date(0),
        workflowId,
      }),
    refetchInterval: (data): number | false => {
      const hasRunningRun = hasRunningOrQueuedRuns(data.state.data);
      if (hasRunningRun) {
        return RUNS_POLL_INTERVAL;
      }
      if (runPollingEnabled === true) {
        return RUNS_POLL_INTERVAL_LONG;
      }
      return false;
    },
  });
  return workflowRuns ?? [];
};

const useRunsData = ({
  displayedNodeIds,
  selectedRunId,
  getRunDetails,
  getNodeRunDetails,
  getTraceResult,
  setDummyWorkflowData,
  setUseDummyWorkflow,
  setNodeRunPresentation,
  clearNodeRunPresentation,
}: RunsDataConfig) => {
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

  const nodeStatuses = useMemo(() => {
    if (selectedRunId === undefined || runData === undefined) {
      return {};
    }
    return Object.fromEntries(
      displayedNodeIds.map((nodeId) => [nodeId, getNodeRunStatus(runData, nodeId).nodeStatus]),
    );
  }, [displayedNodeIds, runData, selectedRunId]);

  const getNodeRunDetailsRef = useRef(getNodeRunDetails);
  useEffect(() => {
    getNodeRunDetailsRef.current = getNodeRunDetails;
  }, [getNodeRunDetails]);

  const getNodeRunTooltipDetails = useCallback(
    (nodeId: string) => {
      if (selectedRunId === undefined) {
        throw new Error('No selected run id available for node run details');
      }
      return getNodeRunDetailsRef.current({ runId: selectedRunId, nodeId });
    },
    [selectedRunId],
  );

  const selectedRunTooltipResolver = useMemo(() => {
    if (selectedRunId === undefined) {
      return undefined;
    }
    return getNodeRunTooltipDetails;
  }, [getNodeRunTooltipDetails, selectedRunId]);

  useEffect(() => {
    if (selectedRunId === undefined) {
      clearNodeRunPresentation();
      setDummyWorkflowData(undefined);
      setUseDummyWorkflow(false);
      return;
    }
    setNodeRunPresentation({
      selectedRunId,
      nodeStatuses: {},
      getNodeRunTooltipDetails: selectedRunTooltipResolver,
    });
    setDummyWorkflowData(undefined);
    setUseDummyWorkflow(false);
  }, [
    clearNodeRunPresentation,
    selectedRunTooltipResolver,
    selectedRunId,
    setDummyWorkflowData,
    setNodeRunPresentation,
    setUseDummyWorkflow,
  ]);

  useEffect(() => {
    if (selectedRunId === undefined) {
      return;
    }
    setNodeRunPresentation({
      selectedRunId,
      nodeStatuses,
      getNodeRunTooltipDetails: selectedRunTooltipResolver,
    });
  }, [nodeStatuses, selectedRunId, selectedRunTooltipResolver, setNodeRunPresentation]);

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

export const SidebarRunsTab = ({ setRunId, getRuns, runPollingEnabled }: SidebarRunsTabProps) => {
  const { workflowId } = useFlow();
  const workflowRuns = useWorkflowRuns({
    workflowId,
    getRuns,
    runPollingEnabled,
  });

  return <RunsList workflowRuns={workflowRuns} onRunSelect={setRunId} />;
};

const useRunsAutoSwitch = (props: SidebarRunsTabProps) => {
  const { setTab } = useSidebar();
  const {
    flow,
    setDummyWorkflowData,
    setUseDummyWorkflow,
    setNodeRunPresentation,
    clearNodeRunPresentation,
  } = useFlow();

  const displayedNodeIds = useMemo(() => flow.nodes.map((node) => node.id), [flow.nodes]);

  useRunsData({
    displayedNodeIds,
    selectedRunId: props.selectedRunId,
    getRunDetails: props.getRunDetails,
    getNodeRunDetails: props.getNodeRunDetails,
    getTraceResult: props.getTraceResult,
    setDummyWorkflowData,
    setUseDummyWorkflow,
    setNodeRunPresentation,
    clearNodeRunPresentation,
  });

  const setTabEffect = useEffectEvent(() => {
    setTab('runs');
  });

  useEffect(() => {
    if (props.selectedRunId !== undefined) {
      setTabEffect();
    }
  }, [props.selectedRunId]);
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

const RunsTriggerContainer = ({ getRuns, runPollingEnabled }: SidebarRunsTabProps) => {
  const { workflowId } = useFlow();
  const workflowRuns = useWorkflowRuns({
    workflowId,
    getRuns,
    runPollingEnabled,
  });
  const isRunning = hasRunningOrQueuedRuns(workflowRuns);
  return <RunsTrigger isRunning={isRunning} />;
};

SidebarRunsTab.__sidebarTabId = 'runs';
SidebarRunsTab.__renderTrigger = (props: SidebarRunsTabProps) => (
  <RunsTriggerContainer {...props} />
);
SidebarRunsTab.__contentClassName = 'min-h-0';
SidebarRunsTab.__useAutoSwitch = useRunsAutoSwitch;
