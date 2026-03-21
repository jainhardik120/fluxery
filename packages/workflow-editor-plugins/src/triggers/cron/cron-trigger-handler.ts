import {
  EMPTY_OBJECT_SCHEMA,
  type NodeExecutionArgs,
  WorkflowNodeHandler,
  type NodeConfigurationField,
  type NodeSchemaLike,
} from '@fluxery/core';
import { NonRetriableError } from 'inngest';

import type { WorkflowTriggerNodeContext } from '../types';

const TRIGGER_CATEGORY = 'trigger';

export class CronTriggerNodeHandler<
  Context extends WorkflowTriggerNodeContext,
> extends WorkflowNodeHandler<Context> {
  override getInputSchema(): NodeSchemaLike {
    return EMPTY_OBJECT_SCHEMA;
  }
  override getOutputSchema(): NodeSchemaLike {
    return EMPTY_OBJECT_SCHEMA;
  }

  override getConfigurationFields(): NodeConfigurationField[] {
    return [
      {
        key: 'cronExpression',
        label: 'Cron Schedule',
        description: 'Define the cron schedule for this trigger.',
        field: 'cronBuilder',
      },
    ];
  }

  override execute(args: NodeExecutionArgs<Context>) {
    const active =
      args.context.trigger.type === 'cron' && args.context.trigger.id === `cron:${args.node.id}`;
    if (!active) {
      throw new NonRetriableError('Trigger is not active');
    }
    return {};
  }

  override getDescription() {
    return 'Entry trigger for scheduler-based runs. Uses cronExpression to register periodic workflow runs.';
  }

  override getCategory() {
    return TRIGGER_CATEGORY;
  }
}
