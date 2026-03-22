import type { WorkflowNodeHandler } from './workflow-node-handler';
import type {
  Edge,
  JsonSerializable,
  Node,
  NodeConfigurationField,
  NodeSchemas,
  WorkflowData,
  WorkflowEditorPluginContext,
  WorkflowLogger,
} from '../../types';
import type { QueryClient } from '@tanstack/react-query';
import type { AnyRouter } from '@trpc/server';
import type { TRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { z } from 'zod';

export type JSONSchemaLike = z.core.JSONSchema._JSONSchema;
export type JSONSchemaObject = z.core.JSONSchema.JSONSchema;
export type NodeOutput = Record<string, unknown>;
export type MaybePromise<T> = Promise<T> | T;
export type DependencyMode = 'all' | 'any';

export type RuntimeNodeFunction<Context> = (
  input: Record<string, unknown>,
  context: Context,
  events: Record<string, string>,
  logger: WorkflowLogger,
  node: Node,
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

export type NodeExecutionArgs<Context> = {
  node: Node;
  input: Record<string, unknown>;
  context: Context;
  logger: WorkflowLogger;
  events: Record<string, string>;
};

export type TRPCClient = TRPCOptionsProxy<
  AnyRouter,
  {
    keyPrefix: false;
  }
>;

export type NodeMutationCallbackContext<ExtraContext extends JsonSerializable = JsonSerializable> =
  {
    currentWorkflowData: WorkflowData;
    previousWorkflowData: WorkflowData;
    extras: ExtraContext;
    pluginContext: WorkflowEditorPluginContext;
    queryClient: QueryClient;
    trpc: TRPCClient;
  };

export type NodeAddedCallbackArgs<ExtraContext extends JsonSerializable = JsonSerializable> =
  NodeMutationCallbackContext<ExtraContext> & {
    node: Node;
  };

export type NodeRemovedCallbackArgs<ExtraContext extends JsonSerializable = JsonSerializable> =
  NodeMutationCallbackContext<ExtraContext> & {
    node: Node;
  };

export type NodeUpdatedCallbackArgs<ExtraContext extends JsonSerializable = JsonSerializable> =
  NodeMutationCallbackContext<ExtraContext> & {
    node: Node;
    previousNode: Node;
  };

export type NodeHandlerRegistry<Context> = Partial<Record<string, WorkflowNodeHandler<Context>>>;

export type RuntimeNodeFunctionRegistry<Context> = Partial<
  Record<string, RuntimeNodeFunction<Context>>
>;

export type NodeRuntime<Context> = {
  getNodeHandler: (nodeType: string | undefined) => WorkflowNodeHandler<Context> | undefined;
  resolveNodeSchema: (node: Node) => ResolvedNodeSchema | undefined;
  resolveNodeSchemaById: (nodeId: string) => ResolvedNodeSchema | undefined;
  resolveNodeSchemaSource: (node: Node) => ResolvedNodeSchemaSource | undefined;
  resolveNodeSchemaSourceById: (nodeId: string) => ResolvedNodeSchemaSource | undefined;
};

export type CreateNodeRuntimeArgs<Context> = {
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
