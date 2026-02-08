import { useEffect, useState } from 'react';

import { type NodeRunDetails, NodeRunStatus } from '@workflow-editor/types';
import { TooltipContent } from '@workspace/ui/components/tooltip';
import { useNodeId } from '@xyflow/react';

import { useFlow } from '../flow-context';

const NodeOutputTooltipContent = ({ tooltipDisplayed }: { tooltipDisplayed?: boolean }) => {
  const { getNodeRunDetails, selectedRunId } = useFlow();
  const nodeId = useNodeId();
  const [outputData, setOutputData] = useState<NodeRunDetails | null>(null);

  useEffect(() => {
    if (tooltipDisplayed === true) {
      void getNodeRunDetails(selectedRunId ?? '', nodeId ?? '')
        .then((details) => {
          setOutputData(details);
          return true;
        })
        .catch(() => {
          setOutputData(null);
        });
    }
  }, [selectedRunId, nodeId, getNodeRunDetails, tooltipDisplayed]);

  if (outputData === null) {
    return null;
  }

  const {
    nodeStatus,
    output: parsedOutput,
    failureReason,
    attempts,
    failingErrorMessage,
    failureErrorStack,
    queuedAt,
    startedAt,
    endedAt,
  } = outputData;

  const errorMessage = failingErrorMessage ?? failureReason;
  const showError =
    nodeStatus === NodeRunStatus.Retrying ||
    nodeStatus === NodeRunStatus.Failing ||
    nodeStatus === NodeRunStatus.Failed;

  return (
    <TooltipContent className="max-h-96 max-w-md overflow-clip">
      <div className="max-h-[inherit] space-y-2 overflow-y-auto text-sm">
        <div>
          <span className="font-semibold">Status: </span>
          <span>{nodeStatus}</span>
        </div>

        {nodeStatus === NodeRunStatus.Waiting && (
          <div className="italic">No data available yet</div>
        )}

        {nodeStatus === NodeRunStatus.Running && (
          <div className="italic">Execution in progress...</div>
        )}

        {showError === true && attempts !== null && (
          <div>
            <span className="font-semibold">Attempts: </span>
            <span>{attempts}</span>
          </div>
        )}

        {showError && errorMessage !== undefined ? (
          <div className="space-y-1">
            <div className="font-semibold">Error:</div>
            <pre className="overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
              {errorMessage}
            </pre>
            {failureErrorStack !== null &&
              failureErrorStack !== undefined &&
              failureErrorStack !== '' && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs">Stack trace</summary>
                  <pre className="mt-1 overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
                    {failureErrorStack}
                  </pre>
                </details>
              )}
          </div>
        ) : null}

        {nodeStatus === NodeRunStatus.Completed && parsedOutput !== null && (
          <div className="space-y-1">
            <div className="font-semibold">Output:</div>
            <pre className="overflow-x-auto rounded p-2 text-xs break-words whitespace-pre-wrap">
              {JSON.stringify(parsedOutput, null, 2)}
            </pre>
          </div>
        )}

        {(queuedAt !== null || startedAt !== null || endedAt !== null) && (
          <div className="mt-2 space-y-1 border-t pt-2 text-xs">
            {queuedAt !== null && queuedAt !== undefined && (
              <div>
                <span className="font-semibold">Queued: </span>
                {queuedAt.toLocaleString()}
              </div>
            )}
            {startedAt !== null && startedAt !== undefined && (
              <div>
                <span className="font-semibold">Started: </span>
                {startedAt.toLocaleString()}
              </div>
            )}
            {endedAt !== null && endedAt !== undefined && (
              <div>
                <span className="font-semibold">Ended: </span>
                {endedAt.toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </TooltipContent>
  );
};

export default NodeOutputTooltipContent;
