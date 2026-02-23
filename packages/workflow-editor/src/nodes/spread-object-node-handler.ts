import type { z } from 'zod';

import {
  WorkflowNodeHandler,
  toObjectSchema,
  type NodeExecutionArgs,
  type NodeSchemaResolutionContext,
} from '../core/runtime';
import { getSourcePropertySchema } from '../core/runtime/handler-utils';

export class SpreadObjectNodeHandler extends WorkflowNodeHandler {
  private readonly inputHandle: string;

  constructor({ inputHandle = 'object' }: { inputHandle?: string } = {}) {
    super();
    this.inputHandle = inputHandle;
  }

  override getInputSchema(): z.core.JSONSchema._JSONSchema {
    return {
      type: 'object',
      properties: {
        [this.inputHandle]: {
          type: 'object',
        },
      },
      required: [this.inputHandle],
      additionalProperties: false,
    };
  }

  override getOutputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    const incomingObjectEdge = context.edges.find(
      (edge) => edge.target === context.node.id && edge.targetHandle === this.inputHandle,
    );
    if (incomingObjectEdge === undefined) {
      return {
        type: 'object',
        properties: {},
        additionalProperties: false,
      };
    }
    const sourcePropertySchema = getSourcePropertySchema(incomingObjectEdge, context);
    const sourceObjectSchema = toObjectSchema(sourcePropertySchema);
    return {
      ...sourceObjectSchema,
      type: 'object',
      properties: { ...sourceObjectSchema.properties },
    };
  }

  override async execute(args: NodeExecutionArgs): Promise<Record<string, unknown>> {
    const value = args.input[this.inputHandle];
    if (
      value === null ||
      value === undefined ||
      typeof value !== 'object' ||
      Array.isArray(value)
    ) {
      return {};
    }
    return value as Record<string, unknown>;
  }

  override getCategory(): string {
    return 'object';
  }

  override getDescription(): string {
    return 'Spreads properties from an incoming object into individual output handles.';
  }
}
