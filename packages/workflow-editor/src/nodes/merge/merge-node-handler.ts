import MergeNode from './merge-node';
import {
  MERGE_OUTPUT_SCHEMA_KEY,
  buildMergeHandleId,
  getMergeInputsFromConfig,
} from './merge-node-utils';

import type { NodeConfigurationField } from '../../types';
import type { z } from 'zod';

import {
  type NodeExecutionArgs,
  type NodeSchemaResolutionContext,
  type ResolvedObjectSchema,
  toObjectSchema,
  WorkflowNodeHandler,
} from '../../core/runtime';
import { getNodeConfiguration, getSchemaFromConfiguration } from '../../core/runtime/handler-utils';

const DEFAULT_OUTPUT_SCHEMA: ResolvedObjectSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const buildMergeInputSchema = (
  outputSchema: ResolvedObjectSchema,
  inputs: { id: string }[],
): ResolvedObjectSchema => {
  const properties: Record<string, z.core.JSONSchema._JSONSchema> = {};
  const outputProperties = outputSchema.properties;
  const outputRequired = outputSchema.required ?? Object.keys(outputProperties);
  const required: string[] = [];

  for (const input of inputs) {
    for (const [field, schema] of Object.entries(outputProperties)) {
      const handleId = buildMergeHandleId(input.id, field);
      properties[handleId] = schema as z.core.JSONSchema._JSONSchema;
      if (outputRequired.includes(field)) {
        required.push(handleId);
      }
    }
  }

  return {
    type: 'object',
    properties,
    required: required.length > 0 ? required : undefined,
    additionalProperties: false,
  };
};

const getMergeOutputSchema = (context: NodeSchemaResolutionContext): ResolvedObjectSchema => {
  const configuredSchema = getSchemaFromConfiguration(context.node, MERGE_OUTPUT_SCHEMA_KEY);
  if (configuredSchema === undefined) {
    return { ...DEFAULT_OUTPUT_SCHEMA };
  }
  return toObjectSchema(configuredSchema);
};

const selectMergeInputId = (
  inputs: { id: string }[],
  outputSchema: ResolvedObjectSchema,
  input: Record<string, unknown>,
): string | null => {
  const outputProperties = outputSchema.properties;
  const outputRequired = outputSchema.required ?? Object.keys(outputProperties);

  const hasAllRequired = (inputId: string) =>
    outputRequired.every((field) => buildMergeHandleId(inputId, field) in input);

  const hasAnyField = (inputId: string) =>
    Object.keys(outputProperties).some((field) => buildMergeHandleId(inputId, field) in input);

  for (const entry of inputs) {
    if (hasAllRequired(entry.id)) {
      return entry.id;
    }
  }

  for (const entry of inputs) {
    if (hasAnyField(entry.id)) {
      return entry.id;
    }
  }

  return null;
};

export class MergeAnyNodeHandler extends WorkflowNodeHandler {
  override getInputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    const outputSchema = getMergeOutputSchema(context);
    const configuration = getNodeConfiguration(context.node);
    const inputs = getMergeInputsFromConfig(configuration);
    return buildMergeInputSchema(outputSchema, inputs);
  }

  override getOutputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    return getMergeOutputSchema(context);
  }

  override getConfigurationFields(): NodeConfigurationField[] {
    return [
      {
        key: MERGE_OUTPUT_SCHEMA_KEY,
        label: 'Output Schema',
        description:
          'Defines the unified output shape. Each merge input must supply values for these fields.',
        editor: 'jsonSchemaBuilder',
        defaultValue: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
      },
    ];
  }

  override getCategory(): string {
    return 'object';
  }

  override getDescription(): string {
    return 'Merges multiple inputs into one unified output and runs when any input completes.';
  }

  override getDependencyMode(_context: NodeSchemaResolutionContext): 'any' {
    return 'any';
  }

  override async execute(args: NodeExecutionArgs): Promise<Record<string, unknown>> {
    const configuration = getNodeConfiguration(args.node);
    const inputs = getMergeInputsFromConfig(configuration);
    if (inputs.length === 0) {
      throw new Error('Merge node has no inputs configured');
    }

    const outputSchema = toObjectSchema(
      getSchemaFromConfiguration(args.node, MERGE_OUTPUT_SCHEMA_KEY),
    );
    const outputProperties = outputSchema.properties;
    const outputRequired = outputSchema.required ?? Object.keys(outputProperties);

    const activeInputId = selectMergeInputId(inputs, outputSchema, args.input);
    if (activeInputId === null) {
      throw new Error('Merge node did not receive input values from any predecessor');
    }

    const output: Record<string, unknown> = {};
    for (const field of Object.keys(outputProperties)) {
      const handleId = buildMergeHandleId(activeInputId, field);
      if (handleId in args.input) {
        output[field] = args.input[handleId];
        continue;
      }
      if (outputRequired.includes(field)) {
        throw new Error(`Merge input '${activeInputId}' is missing required field '${field}'`);
      }
    }

    return output;
  }
  override getRenderer(): React.ComponentType<{ nodeId: string }> {
    return MergeNode;
  }
}
