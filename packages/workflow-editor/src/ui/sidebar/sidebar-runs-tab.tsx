import { useEffect, useEffectEvent } from 'react';

import { FunctionRunStatus } from '@workflow-editor/graphql/graphql';
import { Badge } from '@workspace/ui/components/badge';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { format } from 'date-fns';

import { useSidebar } from './sidebar-context';

import { useFlow } from '../flow-context';

const dateFormat = 'MMM d, h:mm:ss a';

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
SidebarRunsTab.__sidebarTabOrder = 2;
SidebarRunsTab.__renderTrigger = () => <RunsTrigger />;
SidebarRunsTab.__contentClassName = 'min-h-0';
SidebarRunsTab.__useAutoSwitch = useRunsAutoSwitch;
