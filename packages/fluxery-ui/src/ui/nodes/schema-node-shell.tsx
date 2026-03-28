import { useMemo, useState } from 'react';

import { ExecutionSuccessHandle, NodeRunStatus } from '@fluxery/core';
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from '@fluxery/design-system/components/tooltip';
import { cn } from '@fluxery/design-system/lib/utils';
import { Position, useNodeId } from '@xyflow/react';

import { BaseHandle } from './base-handle';
import { BaseNode, BaseNodeContent, BaseNodeHeader, BaseNodeHeaderTitle } from './base-node';
import NodeOutputTooltipContent from './node-output-tooltip-content';

import { useFlow } from '../flow-context';

export const SchemaNodeShell = ({
  title,
  className,
  showTriggerHandle = true,
  children,
}: {
  title: string;
  className?: string;
  showTriggerHandle?: boolean;
  children: React.ReactNode;
}) => {
  const { selectedRunId, nodeRunStatuses, getNodeRunTooltipDetails } = useFlow();
  const nodeId = useNodeId();

  const nodeStatus = useMemo(() => {
    if (nodeId === null) {
      return NodeRunStatus.Waiting;
    }
    return nodeRunStatuses[nodeId] ?? NodeRunStatus.Waiting;
  }, [nodeId, nodeRunStatuses]);

  const borderClass = useMemo(() => {
    switch (nodeStatus) {
      case NodeRunStatus.Completed:
        return 'border-green-500';
      case NodeRunStatus.Failed:
        return 'border-red-500';
      case NodeRunStatus.Retrying:
        return 'border-yellow-500 animate-pulse';
      case NodeRunStatus.Running:
        return 'border-blue-500 animate-pulse';
      case NodeRunStatus.Failing:
        return 'border-yellow-500';
      case NodeRunStatus.Waiting:
      default:
        return 'border-gray-300';
    }
  }, [nodeStatus]);

  const [tooltipDisplayed, setTooltipDisplayed] = useState(false);

  return (
    <TooltipProvider>
      <Tooltip
        open={tooltipDisplayed}
        onOpenChange={(open) => {
          if (selectedRunId === undefined && open) {
            return;
          }
          setTooltipDisplayed(open);
        }}
      >
        <TooltipTrigger asChild>
          <BaseNode className={cn('w-56', borderClass, className)}>
            <BaseNodeHeader className="relative border-b">
              {showTriggerHandle ? (
                <BaseHandle
                  className="rounded-none"
                  id="trigger"
                  position={Position.Left}
                  type="target"
                />
              ) : null}
              <BaseHandle
                className="rounded-none"
                id={ExecutionSuccessHandle}
                position={Position.Right}
                title="True when the node succeeds. False when it fails."
                type="source"
              />
              <BaseNodeHeaderTitle className="text-center">{title}</BaseNodeHeaderTitle>
            </BaseNodeHeader>
            <BaseNodeContent className="w-full px-0 py-2">{children}</BaseNodeContent>
          </BaseNode>
        </TooltipTrigger>
        <NodeOutputTooltipContent
          getNodeRunTooltipDetails={getNodeRunTooltipDetails}
          selectedRunId={selectedRunId}
          tooltipDisplayed={tooltipDisplayed}
        />
      </Tooltip>
    </TooltipProvider>
  );
};
