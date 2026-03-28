import type {
  FluxeryPluginContext,
  JsonSerializable,
  Node,
  NodeConfigurationField,
  NodeHandlerRegistry,
  NodeRunDetails,
  NodeRunStatus,
  NodeRuntime,
  NodeSchemas,
  WorkflowData,
} from '@fluxery/core';
import type { QueryClient } from '@tanstack/react-query';
import type { Connection, Edge, OnEdgesChange, OnNodesChange } from '@xyflow/react';
import type { JSONSchema } from 'zod/v4/core';

export type FluxeryTheme = 'light' | 'dark' | 'system';

export type FluxeryConfigValue =
  | string
  | number
  | boolean
  | null
  | FluxeryConfigValue[]
  | FluxeryConfigRecord;

export type FluxeryConfigRecord = {
  [key: string]: FluxeryConfigValue | undefined;
};

export type FluxerySpecialFieldContext = {
  field?: NodeConfigurationField;
  configuration?: FluxeryConfigRecord;
  node?: Node;
  schema?: JSONSchema._JSONSchema;
  theme: FluxeryTheme;
};

export type FluxerySpecialFieldRendererProps = {
  value: unknown;
  onChange: (value: unknown) => void;
  context?: FluxerySpecialFieldContext;
};

export type FluxerySpecialFieldConfig =
  | {
      type: 'options';
      options:
        | Record<string, string>
        | ((context?: FluxerySpecialFieldContext) => Record<string, string>);
    }
  | {
      type: 'editor';
      component: React.ComponentType<FluxerySpecialFieldRendererProps>;
      display?: 'inline' | 'dialog';
      dialogTitle?: string;
      dialogDescription?: string;
    };

export type FluxerySpecialFields = Record<string, FluxerySpecialFieldConfig>;

export type FluxeryFlowViewProps = {
  nodes: Node[];
  edges: Edge[];
  onNodesChange?: OnNodesChange;
  onEdgesChange?: OnEdgesChange;
  onConnect?: (params: Connection) => void;
  onDragOver?: React.DragEventHandler<HTMLDivElement>;
  onDrop?: React.DragEventHandler<HTMLDivElement>;
  isValidConnection: (edge: Connection | Edge) => boolean;
};

export type FluxeryEditingApi = {
  addNode: (params: {
    type: string;
    position: { x: number; y: number };
    data: { configuration?: FluxeryConfigRecord | null };
  }) => string;
  connectNodes: (params: Connection) => string;
  layoutWorkflow: () => Promise<void>;
};

export type NodeRunPresentation = {
  selectedRunId?: string;
  nodeStatuses: Record<string, NodeRunStatus>;
  getNodeRunTooltipDetails?: (nodeId: string) => Promise<NodeRunDetails>;
};

export type FluxeryContextValue<
  Context extends object = object,
  ExtraContext extends JsonSerializable = JsonSerializable,
> = {
  theme: FluxeryTheme;
  nodeSchemas: NodeSchemas;
  nodeHandlers?: NodeHandlerRegistry<Context>;
  specialFields?: FluxerySpecialFields;
  pluginContext: FluxeryPluginContext;
  extras: ExtraContext;
  selectedNode: string | null;
  selectedRunId?: string;
  nodeRunStatuses: Record<string, NodeRunStatus>;
  getNodeRunTooltipDetails?: (nodeId: string) => Promise<NodeRunDetails>;
  setNodeRunPresentation: (value: NodeRunPresentation) => void;
  clearNodeRunPresentation: () => void;
  dummyWorkflowData?: WorkflowData;
  setDummyWorkflowData: React.Dispatch<React.SetStateAction<WorkflowData | undefined>>;
  useDummyWorkflow: boolean;
  setUseDummyWorkflow: React.Dispatch<React.SetStateAction<boolean>>;
  onLayout: () => Promise<void>;
  flow: FluxeryFlowViewProps;
  nodeRuntime: NodeRuntime<Context>;
  isReadOnly: boolean;
  editing: FluxeryEditingApi | null;
};

export type FluxeryProviderProps<
  Context extends object,
  ExtraContext extends JsonSerializable = JsonSerializable,
> = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (data: WorkflowData) => void;
  layoutEngine?: LayoutEngine;
  queryClient?: QueryClient;
  theme: FluxeryTheme;
  nodeSchemas: NodeSchemas;
  nodeHandlers?: NodeHandlerRegistry<Context>;
  specialFields?: FluxerySpecialFields;
  pluginContext: FluxeryPluginContext;
  extras: ExtraContext;
};

export type PluginTRPCProviderProps = {
  children: React.ReactNode;
  pluginContext: FluxeryPluginContext;
  queryClient?: QueryClient;
};

export type LayoutEngine = {
  layout: (nodes: Node[], edges: Edge[]) => Promise<{ nodes: Node[]; edges: Edge[] }>;
};
