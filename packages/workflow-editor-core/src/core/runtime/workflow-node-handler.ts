import type React from 'react';

import { parseSchemaOrThrow, toEventSchemaLike } from './schema-utils';

import type {
  DependencyMode,
  MaybePromise,
  NodeAddedCallbackArgs,
  NodeEventSchemaLike,
  NodeExecutionArgs,
  NodeOutput,
  NodeRemovedCallbackArgs,
  NodeSchemaLike,
  NodeSchemaResolutionContext,
  NodeUpdatedCallbackArgs,
  RuntimeNodeFunction,
} from './types';
import type { JsonSerializable, NodeConfigurationField, NodeSchema } from '../../types';
import type { z } from 'zod';

export abstract class WorkflowNodeHandler<Context> {
  abstract getInputSchema(context: NodeSchemaResolutionContext): NodeSchemaLike | undefined;
  abstract getOutputSchema(context: NodeSchemaResolutionContext): NodeSchemaLike | undefined;

  getEvents(
    _context: NodeSchemaResolutionContext,
  ): Record<string, NodeEventSchemaLike> | undefined {
    return undefined;
  }

  getCategory(_context: NodeSchemaResolutionContext): string | undefined {
    return undefined;
  }

  getDescription(_context: NodeSchemaResolutionContext): string | undefined {
    return undefined;
  }

  getConfigurationFields(
    _context: NodeSchemaResolutionContext,
  ): NodeConfigurationField[] | undefined {
    return undefined;
  }

  getDependencyMode(_context: NodeSchemaResolutionContext): DependencyMode {
    return 'all';
  }

  getRenderer?(): React.ComponentType<{ nodeId: string }>;

  execute(_args: NodeExecutionArgs<Context>): MaybePromise<NodeOutput> {
    throw new Error('Node execution is not implemented for this node type');
  }

  onNodeAdded<ExtraContext extends JsonSerializable = JsonSerializable, PluginContext = unknown>(
    _args: NodeAddedCallbackArgs<ExtraContext, PluginContext>,
  ): MaybePromise<void> {}

  onNodeRemoved<ExtraContext extends JsonSerializable = JsonSerializable, PluginContext = unknown>(
    _args: NodeRemovedCallbackArgs<ExtraContext, PluginContext>,
  ): MaybePromise<void> {}

  onNodeUpdated<ExtraContext extends JsonSerializable = JsonSerializable, PluginContext = unknown>(
    _args: NodeUpdatedCallbackArgs<ExtraContext, PluginContext>,
  ): MaybePromise<void> {}
}

export class BasicInputOutputNodeHandler<Context> extends WorkflowNodeHandler<Context> {
  private readonly nodeSchema: NodeSchema;
  private readonly nodeFunction?: RuntimeNodeFunction<Context>;

  constructor(nodeSchema: NodeSchema, nodeFunction?: RuntimeNodeFunction<Context>) {
    super();
    this.nodeSchema = nodeSchema;
    this.nodeFunction = nodeFunction;
  }

  override getInputSchema(): z.ZodObject {
    return this.nodeSchema.input;
  }

  override getOutputSchema(): z.ZodObject {
    return this.nodeSchema.output;
  }

  override getEvents(): Record<string, NodeEventSchemaLike> | undefined {
    return toEventSchemaLike(this.nodeSchema.events);
  }

  override getCategory(): string {
    return this.nodeSchema.category;
  }

  override getDescription(): string {
    return this.nodeSchema.description;
  }

  override async execute(args: NodeExecutionArgs<Context>): Promise<NodeOutput> {
    if (this.nodeFunction === undefined) {
      throw new Error(
        `Node function is not defined for node type '${args.node.type ?? 'unknown'}'`,
      );
    }
    const parsedInput = parseSchemaOrThrow(this.nodeSchema.input, args.input, 'Invalid input');
    const output = await this.nodeFunction(
      parsedInput as Record<string, unknown>,
      args.context,
      args.events,
      args.logger,
      args.node,
    );
    return parseSchemaOrThrow(this.nodeSchema.output, output, 'Invalid output') as NodeOutput;
  }
}
