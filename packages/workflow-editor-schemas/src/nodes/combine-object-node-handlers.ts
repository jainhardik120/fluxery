import {
  getSchemaFromConfiguration,
  getSourcePropertySchema,
  WorkflowNodeHandler,
  toObjectSchema,
  TriggerHandle,
  type NodeExecutionArgs,
  type NodeConfigurationField,
  type NodeSchemaResolutionContext,
  type ResolvedObjectSchema,
} from '@hardik-jain/workflow-editor-core';

import type { z } from 'zod';

export class CombineObjectNodeHandler<Context> extends WorkflowNodeHandler<Context> {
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
        edge.targetHandle === TriggerHandle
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
        editor: 'jsonSchemaBuilder',
        defaultValue: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];
  }

  override async execute(args: NodeExecutionArgs<Context>): Promise<Record<string, unknown>> {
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
}
