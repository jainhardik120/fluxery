import { FunctionRunStatus } from '@workflow-editor/graphql/graphql';
import { Badge } from '@workspace/ui/components/badge';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { format } from 'date-fns';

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

export const RunsTab = () => {
  const { workflowRuns, setRunId } = useFlow();
  if (workflowRuns === undefined || workflowRuns.length === 0) {
    return (
      <div className="text-muted-foreground flex h-32 items-center justify-center p-4 text-center text-sm">
        No workflow runs yet
      </div>
    );
  }

  return (
    <ScrollArea className="h-full w-full p-4">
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
