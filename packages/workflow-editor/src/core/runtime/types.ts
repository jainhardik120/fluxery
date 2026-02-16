import type { WorkflowNodeHandler } from './workflow-node-handler';
import type { Edge, ExecutionContext, Node, NodeSchemas } from '../../types';
import type { Logger } from 'inngest';
import type { z } from 'zod';

export type JSONSchemaLike = z.core.JSONSchema._JSONSchema;
export type JSONSchemaObject = z.core.JSONSchema.JSONSchema;
export type NodeOutput = Record<string, unknown>;
export type MaybePromise<T> = Promise<T> | T;

export type RuntimeNodeFunction<Context extends ExecutionContext> = (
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
};

export type ResolvedNodeSchemaSource = {
  input: NodeSchemaLike;
  output: NodeSchemaLike;
  events?: Record<string, NodeEventSchemaLike>;
  configurationFields?: NodeConfigurationField[];
  category: string;
  description: string;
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

export type CreateNodeRuntimeArgs<Context extends ExecutionContext = ExecutionContext> = {
  nodes: Node[];
  edges: Edge[];
  nodeSchemas: NodeSchemas;
  nodeFunctions?: RuntimeNodeFunctionRegistry<Context>;
  nodeHandlers?: NodeHandlerRegistry<Context>;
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
