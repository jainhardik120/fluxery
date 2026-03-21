import {
  EMPTY_OBJECT_SCHEMA,
  getSchemaFromConfiguration,
  type NodeExecutionArgs,
  WorkflowNodeHandler,
  type NodeConfigurationField,
  type NodeSchemaLike,
  type NodeSchemaResolutionContext,
} from '@fluxery/core';
import { NonRetriableError } from 'inngest';

import type { WorkflowTriggerNodeContext } from '../types';
import type { z } from 'zod';

const TRIGGER_CATEGORY = 'trigger';

export class ManualTriggerNodeHandler<
  Context extends WorkflowTriggerNodeContext,
> extends WorkflowNodeHandler<Context> {
  override getInputSchema(): z.core.JSONSchema._JSONSchema {
    return EMPTY_OBJECT_SCHEMA;
  }
  override getOutputSchema(context: NodeSchemaResolutionContext): NodeSchemaLike | undefined {
    return getSchemaFromConfiguration(context.node, 'payloadSchema') ?? EMPTY_OBJECT_SCHEMA;
  }

  override getConfigurationFields(): NodeConfigurationField[] {
    return [
      {
        key: 'payloadSchema',
        label: 'Payload Schema',
        description: 'Define the schema for the trigger payload.',
        field: 'jsonSchemaBuilder',
      },
    ];
  }

  override execute(args: NodeExecutionArgs<Context>) {
    const active =
      args.context.trigger.type === 'manual' &&
      args.context.trigger.id === `manual:${args.node.id}`;
    if (!active) {
      throw new NonRetriableError('Trigger is not active');
    }
    return args.context.trigger.data ?? {};
  }

  override getDescription() {
    return 'Entry trigger for manual runs. Emits trigger metadata and payload when the workflow is run manually.';
  }

  override getCategory() {
    return TRIGGER_CATEGORY;
  }
}
