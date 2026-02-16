/* eslint-disable sonarjs/function-return-type */

import type { z } from 'zod';

import {
  WorkflowNodeHandler,
  toObjectSchema,
  type NodeConfigurationField,
  type NodeExecutionArgs,
  type NodeSchemaResolutionContext,
} from '../../core/node-runtime';
import { TypeScriptExecutor } from '../../execution/typescript-executor';
import { getNodeConfiguration, getSchemaFromConfiguration } from '../shared/handler-utils';

const EMPTY_SCHEMA: z.core.JSONSchema.JSONSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

export class RunCodeNodeHandler extends WorkflowNodeHandler {
  private readonly codeField: string;
  private readonly inputSchemaField: string;
  private readonly outputSchemaField: string;
  private readonly timeoutMsField: string;
  private readonly memoryLimitBytesField: string;

  constructor({
    codeField = 'code',
    inputSchemaField = 'inputSchema',
    outputSchemaField = 'outputSchema',
    timeoutMsField = 'timeoutMs',
    memoryLimitBytesField = 'memoryLimitBytes',
  }: {
    codeField?: string;
    inputSchemaField?: string;
    outputSchemaField?: string;
    timeoutMsField?: string;
    memoryLimitBytesField?: string;
  } = {}) {
    super();
    this.codeField = codeField;
    this.inputSchemaField = inputSchemaField;
    this.outputSchemaField = outputSchemaField;
    this.timeoutMsField = timeoutMsField;
    this.memoryLimitBytesField = memoryLimitBytesField;
  }

  override getInputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    return getSchemaFromConfiguration(context.node, this.inputSchemaField) ?? EMPTY_SCHEMA;
  }

  override getOutputSchema(context: NodeSchemaResolutionContext): z.core.JSONSchema._JSONSchema {
    return getSchemaFromConfiguration(context.node, this.outputSchemaField) ?? EMPTY_SCHEMA;
  }

  override getConfigurationFields(): NodeConfigurationField[] {
    return [
      {
        key: this.inputSchemaField,
        label: 'Input Schema',
        description: 'Define the runtime input schema for this code node.',
        type: 'object',
        editor: 'jsonSchemaBuilder',
        defaultValue: EMPTY_SCHEMA,
      },
      {
        key: this.outputSchemaField,
        label: 'Output Schema',
        description: 'Define the expected output schema for this code node.',
        type: 'object',
        editor: 'jsonSchemaBuilder',
        defaultValue: EMPTY_SCHEMA,
      },
      {
        key: this.codeField,
        label: 'Code',
        description: 'Write JavaScript/TypeScript that returns an object matching output schema.',
        type: 'string',
        editor: 'codeEditor',
        defaultValue: 'return {};',
        codeEditorInputSchemaField: this.inputSchemaField,
        codeEditorOutputSchemaField: this.outputSchemaField,
      },
      {
        key: this.timeoutMsField,
        label: 'Timeout (ms)',
        description: 'Maximum execution time in milliseconds.',
        type: 'number',
      },
      {
        key: this.memoryLimitBytesField,
        label: 'Memory Limit (bytes)',
        description: 'Maximum QuickJS memory limit in bytes.',
        type: 'number',
      },
    ];
  }

  override async execute(args: NodeExecutionArgs): Promise<Record<string, unknown>> {
    const configuration = getNodeConfiguration(args.node);
    const code = configuration[this.codeField];
    if (typeof code !== 'string' || code.trim().length === 0) {
      throw new Error(`Run code node requires a non-empty '${this.codeField}' field`);
    }

    const timeoutMsRaw = configuration[this.timeoutMsField];
    const memoryLimitBytesRaw = configuration[this.memoryLimitBytesField];
    const timeoutMs = typeof timeoutMsRaw === 'number' ? timeoutMsRaw : undefined;
    const memoryLimitBytes =
      typeof memoryLimitBytesRaw === 'number' ? memoryLimitBytesRaw : undefined;
    const executor = new TypeScriptExecutor({ timeoutMs, memoryLimitBytes });

    const inputSchema = toObjectSchema(
      getSchemaFromConfiguration(args.node, this.inputSchemaField),
    );
    const outputSchema = toObjectSchema(
      getSchemaFromConfiguration(args.node, this.outputSchemaField),
    );

    const result = await executor.execute(code, args.input, inputSchema, outputSchema);
    if (!result.success) {
      throw new Error(result.error ?? 'Run code execution failed');
    }
    const output = result.data;
    if (
      output === null ||
      output === undefined ||
      typeof output !== 'object' ||
      Array.isArray(output)
    ) {
      throw new Error('Run code node must return an object output');
    }
    return output as Record<string, unknown>;
  }

  override getCategory(): string {
    return 'code';
  }

  override getDescription(): string {
    return 'Executes user-provided TypeScript/JavaScript with dynamic input and output schemas.';
  }

  override getCustomNode(): string {
    return 'run-code';
  }
}
