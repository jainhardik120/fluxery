/* eslint-disable sonarjs/function-return-type */

import type { z } from 'zod';

import {
  WorkflowNodeHandler,
  toObjectSchema,
  type NodeConfigurationField,
  type NodeExecutionArgs,
  type NodeSchemaResolutionContext,
  type ResolvedObjectSchema,
} from '../../core/node-runtime';
import { getSchemaFromConfiguration, getSourcePropertySchema } from '../shared/handler-utils';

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

  override getCustomNode(): string {
    return 'spread-object';
  }
}

export class CombineObjectNodeHandler extends WorkflowNodeHandler {
  private readonly outputHandle: string;
  private readonly inputSchemaField: string;

  constructor({
    outputHandle = 'result',
    inputSchemaField = 'inputSchema',
  }: {
    outputHandle?: string;
    inputSchemaField?: string;
  } = {}) {
    super();
    this.outputHandle = outputHandle;
    this.inputSchemaField = inputSchemaField;
  }

  private getCombinedInputSchema(context: NodeSchemaResolutionContext): ResolvedObjectSchema {
    const configuredInputSchema = toObjectSchema(
      getSchemaFromConfiguration(context.node, this.inputSchemaField),
    );
    const combinedProperties: Record<string, z.core.JSONSchema._JSONSchema> = {
      ...configuredInputSchema.properties,
    };
    const required = new Set(configuredInputSchema.required ?? Object.keys(combinedProperties));

    for (const edge of context.edges) {
      if (
        edge.target !== context.node.id ||
        edge.targetHandle === undefined ||
        edge.targetHandle === null ||
        edge.targetHandle === '' ||
        edge.targetHandle === 'trigger'
      ) {
        continue;
      }
      const sourceSchema = getSourcePropertySchema(edge, context);
      if (sourceSchema === undefined) {
        continue;
      }
      combinedProperties[edge.targetHandle] = sourceSchema;
      required.add(edge.targetHandle);
    }

    return {
      ...configuredInputSchema,
      type: 'object',
      properties: combinedProperties,
      required: Array.from(required),
    };
  }

  override getInputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    return this.getCombinedInputSchema(context);
  }

  override getOutputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    const inputSchema = this.getCombinedInputSchema(context);
    return {
      type: 'object',
      properties: {
        [this.outputHandle]: {
          type: 'object',
          properties: inputSchema.properties,
          required: inputSchema.required,
          additionalProperties: false,
        },
      },
      required: [this.outputHandle],
      additionalProperties: false,
    };
  }

  override getConfigurationFields(): NodeConfigurationField[] {
    return [
      {
        key: this.inputSchemaField,
        label: 'Input Schema',
        description:
          'Optional base schema. Runtime inputs connected via edges are merged into this schema.',
        type: 'object',
        editor: 'jsonSchemaBuilder',
        defaultValue: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];
  }

  override async execute(args: NodeExecutionArgs): Promise<Record<string, unknown>> {
    return {
      [this.outputHandle]: { ...args.input },
    };
  }

  override getCategory(): string {
    return 'object';
  }

  override getDescription(): string {
    return 'Combines all node inputs into a single output object.';
  }

  override getCustomNode(): string {
    return 'combine-object';
  }
}
