import { z } from 'zod';

import type { Edge, ExecutionContext, Node, NodeEvent, NodeSchema, NodeSchemas } from '../types';
import type { Logger } from 'inngest';

type JSONSchemaLike = z.core.JSONSchema._JSONSchema;
type JSONSchemaObject = z.core.JSONSchema.JSONSchema;
type NodeOutput = Record<string, unknown>;
type MaybePromise<T> = Promise<T> | T;

type RuntimeNodeFunction<Context extends ExecutionContext> = (
  input: Record<string, unknown>,
  context: Context,
  events: Record<string, string>,
  logger: Logger,
) => MaybePromise<NodeOutput>;

export type NodeSchemaLike = z.ZodTypeAny | JSONSchemaLike;

export type NodeEventSchemaLike = {
  description: string;
  data: NodeSchemaLike;
};

export type ResolvedObjectSchema = JSONSchemaObject & {
  type: 'object';
  properties: Record<string, JSONSchemaLike>;
  required?: string[];
};

export type ResolvedNodeEventSchema = {
  description: string;
  data: ResolvedObjectSchema;
};

export type ResolvedNodeSchema = {
  input: ResolvedObjectSchema;
  output: ResolvedObjectSchema;
  events?: Record<string, ResolvedNodeEventSchema>;
  configurationFields?: NodeConfigurationField[];
  category: string;
  description: string;
  customNode?: string;
};

export type ResolvedNodeSchemaSource = {
  input: NodeSchemaLike;
  output: NodeSchemaLike;
  events?: Record<string, NodeEventSchemaLike>;
  configurationFields?: NodeConfigurationField[];
  category: string;
  description: string;
  customNode?: string;
};

export type NodeConfigurationFieldType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'object'
  | 'array';

export type NodeConfigurationField = {
  key: string;
  label: string;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  type: NodeConfigurationFieldType;
  editor?: 'default' | 'jsonSchemaBuilder' | 'codeEditor';
  codeEditorInputSchemaField?: string;
  codeEditorOutputSchemaField?: string;
};

export type NodeSchemaResolutionContext = {
  node: Node;
  nodes: Node[];
  edges: Edge[];
  nodeSchemas: NodeSchemas;
  resolveNodeSchema: (nodeId: string) => ResolvedNodeSchema | undefined;
  resolveNodeSchemaSource: (nodeId: string) => ResolvedNodeSchemaSource | undefined;
};

export type NodeExecutionArgs<Context extends ExecutionContext = ExecutionContext> = {
  node: Node;
  input: Record<string, unknown>;
  context: Context;
  logger: Logger;
  events: Record<string, string>;
};

export type NodeHandlerRegistry<Context extends ExecutionContext = ExecutionContext> = Partial<
  Record<string, WorkflowNodeHandler<Context>>
>;

export type RuntimeNodeFunctionRegistry<Context extends ExecutionContext = ExecutionContext> =
  Partial<Record<string, RuntimeNodeFunction<Context>>>;

export type NodeRuntime<Context extends ExecutionContext = ExecutionContext> = {
  getNodeHandler: (nodeType: string | undefined) => WorkflowNodeHandler<Context> | undefined;
  resolveNodeSchema: (node: Node) => ResolvedNodeSchema | undefined;
  resolveNodeSchemaById: (nodeId: string) => ResolvedNodeSchema | undefined;
  resolveNodeSchemaSource: (node: Node) => ResolvedNodeSchemaSource | undefined;
  resolveNodeSchemaSourceById: (nodeId: string) => ResolvedNodeSchemaSource | undefined;
};

const EMPTY_OBJECT_SCHEMA: ResolvedObjectSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const createEmptyObjectSchema = (): ResolvedObjectSchema => ({
  ...EMPTY_OBJECT_SCHEMA,
  properties: {},
});

const isZodSchema = (schema: unknown): schema is z.ZodTypeAny => {
  return (
    schema !== null &&
    schema !== undefined &&
    typeof schema === 'object' &&
    'safeParse' in schema &&
    typeof (schema as { safeParse?: unknown }).safeParse === 'function'
  );
};

const normalizeRequired = (required: unknown): string[] | undefined => {
  if (!Array.isArray(required)) {
    return undefined;
  }
  const entries = required.filter((item): item is string => typeof item === 'string');
  return entries.length > 0 ? entries : undefined;
};

const normalizeProperties = (properties: unknown): Record<string, JSONSchemaLike> => {
  if (properties === null || properties === undefined || typeof properties !== 'object') {
    return {};
  }
  return properties as Record<string, JSONSchemaLike>;
};

export const toObjectSchema = (schema: NodeSchemaLike | undefined): ResolvedObjectSchema => {
  if (schema === undefined || typeof schema === 'boolean') {
    return createEmptyObjectSchema();
  }

  const jsonSchema = isZodSchema(schema)
    ? (z.toJSONSchema(schema) as JSONSchemaLike)
    : (schema as JSONSchemaLike);

  if (typeof jsonSchema !== 'object' || Array.isArray(jsonSchema)) {
    return createEmptyObjectSchema();
  }

  const schemaObj = jsonSchema as Record<string, unknown>;
  const hasObjectShape = schemaObj.type === 'object' || schemaObj.properties !== undefined;
  if (!hasObjectShape) {
    return createEmptyObjectSchema();
  }

  const properties = normalizeProperties(schemaObj.properties);
  const required = normalizeRequired(schemaObj.required);

  return {
    ...(schemaObj as JSONSchemaObject),
    type: 'object',
    properties,
    ...(required !== undefined ? { required } : {}),
  };
};

const toEventSchemaLike = (
  events: Record<string, NodeEvent> | undefined,
): Record<string, NodeEventSchemaLike> | undefined => {
  if (events === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(events).map(([eventName, eventDefinition]) => [
      eventName,
      {
        description: eventDefinition.description,
        data: eventDefinition.data,
      },
    ]),
  );
};

const toResolvedEvents = (
  events: Record<string, NodeEventSchemaLike> | undefined,
): Record<string, ResolvedNodeEventSchema> | undefined => {
  if (events === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(events).map(([eventName, eventDefinition]) => [
      eventName,
      {
        description: eventDefinition.description,
        data: toObjectSchema(eventDefinition.data),
      },
    ]),
  );
};

export type SchemaParseResult =
  | {
      success: true;
      data: unknown;
    }
  | {
      success: false;
      error: string;
    };

export const safeParseSchema = (
  schema: NodeSchemaLike | undefined,
  value: unknown,
): SchemaParseResult => {
  if (schema === undefined || !isZodSchema(schema)) {
    return { success: true, data: value };
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.message,
    };
  }
  return {
    success: true,
    data: parsed.data,
  };
};

export const parseSchemaOrThrow = (
  schema: NodeSchemaLike | undefined,
  value: unknown,
  errorPrefix: string,
): unknown => {
  const parsed = safeParseSchema(schema, value);
  if (!parsed.success) {
    throw new Error(`${errorPrefix}: ${parsed.error}`);
  }
  return parsed.data;
};

export abstract class WorkflowNodeHandler<Context extends ExecutionContext = ExecutionContext> {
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

  getCustomNode(_context: NodeSchemaResolutionContext): string | undefined {
    return undefined;
  }

  getConfigurationFields(
    _context: NodeSchemaResolutionContext,
  ): NodeConfigurationField[] | undefined {
    return undefined;
  }

  execute(_args: NodeExecutionArgs<Context>): MaybePromise<NodeOutput> {
    throw new Error('Node execution is not implemented for this node type');
  }
}

export class BasicInputOutputNodeHandler<
  Context extends ExecutionContext = ExecutionContext,
> extends WorkflowNodeHandler<Context> {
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

  override getCustomNode(): string | undefined {
    return this.nodeSchema.customNode;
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
    );
    return parseSchemaOrThrow(this.nodeSchema.output, output, 'Invalid output') as NodeOutput;
  }
}

const getStaticSchemaSource = (
  nodeSchema: NodeSchema | undefined,
): ResolvedNodeSchemaSource | undefined => {
  if (nodeSchema === undefined) {
    return undefined;
  }
  return {
    input: nodeSchema.input,
    output: nodeSchema.output,
    events: toEventSchemaLike(nodeSchema.events),
    category: nodeSchema.category,
    description: nodeSchema.description,
    customNode: nodeSchema.customNode,
  };
};

export const createNodeRuntime = <Context extends ExecutionContext = ExecutionContext>({
  nodes,
  edges,
  nodeSchemas,
  nodeFunctions,
  nodeHandlers,
}: {
  nodes: Node[];
  edges: Edge[];
  nodeSchemas: NodeSchemas;
  nodeFunctions?: RuntimeNodeFunctionRegistry<Context>;
  nodeHandlers?: NodeHandlerRegistry<Context>;
}): NodeRuntime<Context> => {
  const nodeById = new Map<string, Node>(nodes.map((node) => [node.id, node]));
  const handlerCache = new Map<string, WorkflowNodeHandler<Context> | undefined>();
  const schemaSourceCache = new Map<string, ResolvedNodeSchemaSource | undefined>();
  const schemaCache = new Map<string, ResolvedNodeSchema | undefined>();
  const resolving = new Set<string>();

  const getNodeHandler = (
    nodeType: string | undefined,
  ): WorkflowNodeHandler<Context> | undefined => {
    if (nodeType === undefined) {
      return undefined;
    }
    if (handlerCache.has(nodeType)) {
      return handlerCache.get(nodeType);
    }
    const customHandler = nodeHandlers?.[nodeType];
    if (customHandler !== undefined) {
      handlerCache.set(nodeType, customHandler);
      return customHandler;
    }
    const staticSchema = nodeSchemas[nodeType];
    if (staticSchema === undefined) {
      handlerCache.set(nodeType, undefined);
      return undefined;
    }
    const staticNodeFunction = nodeFunctions?.[nodeType];
    const defaultHandler = new BasicInputOutputNodeHandler(staticSchema, staticNodeFunction);
    handlerCache.set(nodeType, defaultHandler);
    return defaultHandler;
  };

  const resolveNodeSchemaById = (nodeId: string): ResolvedNodeSchema | undefined => {
    const node = nodeById.get(nodeId);
    if (node === undefined) {
      return undefined;
    }
    return resolveNodeSchema(node);
  };

  const resolveNodeSchemaSourceById = (nodeId: string): ResolvedNodeSchemaSource | undefined => {
    const node = nodeById.get(nodeId);
    if (node === undefined) {
      return undefined;
    }
    return resolveNodeSchemaSource(node);
  };

  const resolveNodeSchemaSource = (node: Node): ResolvedNodeSchemaSource | undefined => {
    if (schemaSourceCache.has(node.id)) {
      return schemaSourceCache.get(node.id);
    }
    const nodeType = node.type;
    if (nodeType === undefined) {
      schemaSourceCache.set(node.id, undefined);
      return undefined;
    }

    if (resolving.has(node.id)) {
      const staticFallback = getStaticSchemaSource(nodeSchemas[nodeType]);
      schemaSourceCache.set(node.id, staticFallback);
      return staticFallback;
    }

    const handler = getNodeHandler(nodeType);
    const staticNodeSchema = nodeSchemas[nodeType];
    if (handler === undefined && staticNodeSchema === undefined) {
      schemaSourceCache.set(node.id, undefined);
      return undefined;
    }

    resolving.add(node.id);
    try {
      const context: NodeSchemaResolutionContext = {
        node,
        nodes,
        edges,
        nodeSchemas,
        resolveNodeSchema: resolveNodeSchemaById,
        resolveNodeSchemaSource: resolveNodeSchemaSourceById,
      };

      const fallback = getStaticSchemaSource(staticNodeSchema);
      const resolved: ResolvedNodeSchemaSource = {
        input: (handler?.getInputSchema(context) ??
          fallback?.input ??
          EMPTY_OBJECT_SCHEMA) as NodeSchemaLike,
        output: (handler?.getOutputSchema(context) ??
          fallback?.output ??
          EMPTY_OBJECT_SCHEMA) as NodeSchemaLike,
        events: handler?.getEvents(context) ?? fallback?.events,
        configurationFields: handler?.getConfigurationFields(context),
        category: handler?.getCategory(context) ?? fallback?.category ?? 'custom',
        description: handler?.getDescription(context) ?? fallback?.description ?? '',
        customNode: handler?.getCustomNode(context) ?? fallback?.customNode,
      };

      schemaSourceCache.set(node.id, resolved);
      return resolved;
    } finally {
      resolving.delete(node.id);
    }
  };

  const resolveNodeSchema = (node: Node): ResolvedNodeSchema | undefined => {
    if (schemaCache.has(node.id)) {
      return schemaCache.get(node.id);
    }

    const source = resolveNodeSchemaSource(node);
    if (source === undefined) {
      schemaCache.set(node.id, undefined);
      return undefined;
    }

    const resolved: ResolvedNodeSchema = {
      input: toObjectSchema(source.input),
      output: toObjectSchema(source.output),
      events: toResolvedEvents(source.events),
      configurationFields: source.configurationFields,
      category: source.category,
      description: source.description,
      customNode: source.customNode,
    };

    schemaCache.set(node.id, resolved);
    return resolved;
  };

  return {
    getNodeHandler,
    resolveNodeSchema,
    resolveNodeSchemaById,
    resolveNodeSchemaSource,
    resolveNodeSchemaSourceById,
  };
};

/* eslint-disable sonarjs/function-return-type */
export const getSchemaProperty = (
  schema: ResolvedObjectSchema | undefined,
  propertyName: string,
): JSONSchemaLike | undefined => {
  return schema?.properties[propertyName];
};
/* eslint-enable sonarjs/function-return-type */
