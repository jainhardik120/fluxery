'use client';

import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';

import {
  type NodeRuntime,
  createNodeRuntime,
  type NodeHandlerRegistry,
  type Node,
  type Edge,
  type WorkflowData,
  type NodeSchemas,
  type NodeConfigurationField,
  type NodeRunDetails,
  type NodeRunStatus,
  ExecutionSuccessHandle,
  TriggerHandle,
  ConditionalEdgeType,
  validateConnection,
  type InferTRPCPluginName,
  type InferTRPCPluginRouter,
  type TRPCPlugin,
  type JsonSerializable,
  type WorkflowEditorPluginContext,
  type TRPCClient,
} from '@fluxery/core';
import {
  defaultShouldDehydrateQuery,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  httpBatchLink,
  httpSubscriptionLink,
  loggerLink,
  splitLink,
  createTRPCClient,
} from '@trpc/client';
import {
  createTRPCContext,
  type DefaultFeatureFlags,
  type TRPCOptionsProxy,
} from '@trpc/tanstack-react-query';
import {
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  type OnEdgesChange,
  type OnNodesChange,
  type Connection,
  ReactFlowProvider,
} from '@xyflow/react';
import equal from 'fast-deep-equal';
import { SuperJSON } from 'superjson';

import { getLayoutEngine, type LayoutEngine } from './layout';
import { dispatchNodeMutationCallbacks, getNodeMutations } from './node-mutation-utils';
import { serializeWorkflowData } from './workflow-data-utils';

import type { JSONSchema } from 'zod/v4/core';

const defaultLayoutEngine = getLayoutEngine('dagre');

const reportNodeMutationCallbackError = (error: unknown): void => {
  (
    globalThis as {
      reportError?: (error: unknown) => void;
    }
  ).reportError?.(error);
};

type FlowProps = {
  nodes: Node[];
  onNodesChange: OnNodesChange;
  edges: Edge[];
  onEdgesChange: OnEdgesChange;
  onConnect: (params: Connection) => string | void;
  onDragOver: React.DragEventHandler<HTMLDivElement>;
  onDrop: React.DragEventHandler<HTMLDivElement>;
  isValidConnection: (edge: Connection | Edge) => boolean;
};

type ContextProps<Context, ExtraContext extends JsonSerializable = JsonSerializable> = {
  theme: 'light' | 'dark' | 'system';
  nodeSchemas: NodeSchemas;
  nodeHandlers?: NodeHandlerRegistry<Context>;
  specialFields?: WorkflowEditorSpecialFields;
  pluginContext: WorkflowEditorPluginContext;
  extras: ExtraContext;
};

export type WorkflowEditorSpecialFieldContext = {
  field?: NodeConfigurationField;
  configuration?: Record<string, unknown>;
  node?: Node;
  schema?: JSONSchema._JSONSchema;
  theme: 'light' | 'dark' | 'system';
};

export type WorkflowEditorSpecialFieldRendererProps = {
  value: unknown;
  onChange: (value: unknown) => void;
  context?: WorkflowEditorSpecialFieldContext;
};

export type WorkflowEditorSpecialFieldConfig =
  | {
      type: 'options';
      options: (() => { data: Record<string, string> | undefined }) | Record<string, string>;
    }
  | {
      type: 'editor';
      component: React.ComponentType<WorkflowEditorSpecialFieldRendererProps>;
      display?: 'inline' | 'dialog';
      dialogTitle?: string;
      dialogDescription?: string;
    };

export type WorkflowEditorSpecialFields = Record<string, WorkflowEditorSpecialFieldConfig>;

type NodeRunPresentation = {
  selectedRunId?: string;
  nodeStatuses: Record<string, NodeRunStatus>;
  getNodeRunTooltipDetails?: (nodeId: string) => Promise<NodeRunDetails>;
};

const areNodeStatusesEqual = (
  a: Record<string, NodeRunStatus>,
  b: Record<string, NodeRunStatus>,
) => {
  const aEntries = Object.entries(a);
  const bEntries = Object.entries(b);
  if (aEntries.length !== bEntries.length) {
    return false;
  }
  return aEntries.every(([nodeId, status]) => b[nodeId] === status);
};

type FlowEditorContextType<Context> = {
  setType: (t: string | null) => void;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  addNode: (params: {
    type: string;
    position: { x: number; y: number };
    data: { configuration?: Record<string, unknown> | undefined | null };
  }) => string;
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
  flow: FlowProps;
  nodeRuntime: NodeRuntime<Context>;
} & ContextProps<Context>;

const FlowEditorContext = createContext<FlowEditorContextType<object> | null>(null);

const { useTRPC, TRPCProvider } = createTRPCContext();

type FlowContextProviderProps<Context> = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  layoutEngine?: LayoutEngine;
} & ContextProps<Context>;

type PluginTRPCProviderProps = {
  children: React.ReactNode;
  pluginContext: WorkflowEditorPluginContext;
  queryClient?: QueryClient;
};

const FlowContextProviderChild = <Context extends object>({
  children,
  initialData,
  onDataChange,
  layoutEngine = defaultLayoutEngine,
  ...rest
}: FlowContextProviderProps<Context> & { queryClient: QueryClient }) => {
  const [type, setType] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { screenToFlowPosition } = useReactFlow();
  const skipNextOnDataChangeRef = useRef(true);
  const previousDataRef = useRef<WorkflowData | null>(null);
  const previousNodeMutationDataRef = useRef<WorkflowData | null>(null);
  const nodeMutationCallbackQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [dataLoaded, setDataLoaded] = useState(false);
  const [nodeRunPresentation, setNodeRunPresentationState] = useState<NodeRunPresentation>({
    selectedRunId: undefined,
    nodeStatuses: {},
  });
  const [dummyWorkflowData, setDummyWorkflowData] = useState<WorkflowData | undefined>(undefined);
  const [useDummyWorkflow, setUseDummyWorkflow] = useState(false);

  const setNodeRunPresentation = useCallback((value: NodeRunPresentation) => {
    setNodeRunPresentationState((current) => {
      if (
        current.selectedRunId === value.selectedRunId &&
        current.getNodeRunTooltipDetails === value.getNodeRunTooltipDetails &&
        areNodeStatusesEqual(current.nodeStatuses, value.nodeStatuses)
      ) {
        return current;
      }
      return value;
    });
  }, []);

  const clearNodeRunPresentation = useCallback(() => {
    setNodeRunPresentationState({
      selectedRunId: undefined,
      nodeStatuses: {},
      getNodeRunTooltipDetails: undefined,
    });
  }, []);

  useEffect(() => {
    if (initialData === undefined) {
      return;
    }
    if (!dataLoaded) {
      setNodes(initialData.nodes);
      setEdges(initialData.edges);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDataLoaded(true);
    }
  }, [initialData, dataLoaded, setNodes, setEdges]);

  useEffect(() => {
    if (!dataLoaded) {
      return;
    }
    const currentData = serializeWorkflowData(nodes, edges);
    if (skipNextOnDataChangeRef.current) {
      skipNextOnDataChangeRef.current = false;
      previousDataRef.current = currentData;
      return;
    }
    if (previousDataRef.current !== null && equal(previousDataRef.current, currentData)) {
      return;
    }
    previousDataRef.current = currentData;
    onDataChange?.(currentData);
  }, [nodes, edges, dataLoaded, onDataChange]);

  const trpc = useTRPC();

  useEffect(() => {
    if (!dataLoaded) {
      return;
    }
    const currentData = serializeWorkflowData(nodes, edges);
    const previousData = previousNodeMutationDataRef.current;
    if (previousData !== null && equal(previousData, currentData)) {
      return;
    }
    previousNodeMutationDataRef.current = currentData;
    if (previousData === null) {
      return;
    }
    if (getNodeMutations(previousData, currentData).length === 0) {
      return;
    }

    nodeMutationCallbackQueueRef.current = nodeMutationCallbackQueueRef.current
      .catch(() => undefined)
      .then(() =>
        dispatchNodeMutationCallbacks({
          currentWorkflowData: currentData,
          previousWorkflowData: previousData,
          nodeHandlers: rest.nodeHandlers,
          extras: rest.extras,
          pluginContext: rest.pluginContext,
          queryClient: rest.queryClient,
          trpc: trpc,
        }),
      )
      .catch((error: unknown) => {
        reportNodeMutationCallbackError(error);
      });
  }, [
    dataLoaded,
    edges,
    nodes,
    rest.extras,
    rest.nodeHandlers,
    rest.pluginContext,
    trpc,
    rest.queryClient,
  ]);

  const nodeRuntime = useMemo(
    () =>
      createNodeRuntime({
        nodes,
        edges,
        nodeSchemas: rest.nodeSchemas,
        nodeHandlers: rest.nodeHandlers,
      }),
    [nodes, edges, rest.nodeSchemas, rest.nodeHandlers],
  );

  const onConnect = useCallback(
    (params: Connection) => {
      const edgeType = params.targetHandle === TriggerHandle ? ConditionalEdgeType : undefined;
      const newEdgeId = crypto.randomUUID();
      const edgeData =
        params.targetHandle === TriggerHandle && params.sourceHandle === ExecutionSuccessHandle
          ? { configuration: true }
          : undefined;
      setEdges((eds) =>
        addEdge({ ...params, type: edgeType, animated: true, id: newEdgeId, data: edgeData }, eds),
      );
      return newEdgeId;
    },
    [setEdges],
  );

  const onDragOver: React.DragEventHandler<HTMLDivElement> = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const addNode = useCallback(
    ({
      type,
      position,
      data,
    }: {
      type: string;
      position: { x: number; y: number };
      data: { configuration?: Record<string, unknown> | undefined | null };
    }) => {
      skipNextOnDataChangeRef.current = true;
      const newNodeId = crypto.randomUUID();
      const newNode: Node = {
        id: newNodeId,
        type,
        position,
        data: data,
      };
      setNodes((nds) => nds.concat(newNode));
      return newNodeId;
    },
    [setNodes],
  );

  const onDrop: React.DragEventHandler<HTMLDivElement> = useCallback(
    (event) => {
      event.preventDefault();
      if (type === null) {
        return;
      }
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNode({ type, position, data: {} });
    },
    [screenToFlowPosition, type, addNode],
  );

  const isValidConnection = useCallback(
    (edge: Connection | Edge) => {
      return validateConnection(edge, nodes, edges, nodeRuntime);
    },
    [edges, nodes, nodeRuntime],
  );

  const selectedNode = useMemo(() => {
    return nodes.find((node) => node.selected === true)?.id ?? null;
  }, [nodes]);

  const onLayout = useCallback(async () => {
    const { nodes: layoutedNodes } = await layoutEngine.layout(nodes, edges);
    setNodes([...layoutedNodes]);
  }, [nodes, edges, setNodes, layoutEngine]);
  const isReadOnly = nodeRunPresentation.selectedRunId !== undefined || useDummyWorkflow;

  let flow: FlowProps;
  if (useDummyWorkflow && dummyWorkflowData !== undefined) {
    flow = {
      nodes: dummyWorkflowData.nodes,
      onNodesChange: () => {},
      edges: dummyWorkflowData.edges,
      onEdgesChange: () => {},
      onConnect: () => {},
      onDragOver: () => {},
      onDrop: () => {},
      isValidConnection,
    };
  } else if (!isReadOnly) {
    flow = {
      nodes,
      onNodesChange,
      edges,
      onEdgesChange,
      onConnect,
      onDragOver,
      onDrop,
      isValidConnection,
    };
  } else {
    flow = {
      nodes,
      onNodesChange: () => {},
      edges,
      onEdgesChange: () => {},
      onConnect: () => {},
      onDragOver: () => {},
      onDrop: () => {},
      isValidConnection,
    };
  }

  return (
    <FlowEditorContext.Provider
      value={{
        ...rest,
        setType: !isReadOnly ? setType : () => {},
        setEdges: !isReadOnly ? setEdges : () => {},
        selectedNode,
        selectedRunId: nodeRunPresentation.selectedRunId,
        nodeRunStatuses: nodeRunPresentation.nodeStatuses,
        getNodeRunTooltipDetails: nodeRunPresentation.getNodeRunTooltipDetails,
        setNodeRunPresentation,
        clearNodeRunPresentation,
        dummyWorkflowData,
        setDummyWorkflowData,
        useDummyWorkflow,
        setUseDummyWorkflow,
        addNode,
        onLayout: !isReadOnly ? onLayout : async () => {},
        nodeRuntime,
        flow,
      }}
    >
      {children}
    </FlowEditorContext.Provider>
  );
};

const ONE_MINUTE_IN_MS = 60_000;

const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: ONE_MINUTE_IN_MS,
      },
      dehydrate: {
        serializeData: SuperJSON.serialize,
        shouldDehydrateQuery: (query): boolean =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
      hydrate: {
        deserializeData: SuperJSON.deserialize,
      },
    },
  });

let clientQueryClientSingleton: QueryClient | undefined;

const getQueryClient = (): QueryClient => {
  if (typeof window === 'undefined') {
    return createQueryClient();
  }
  clientQueryClientSingleton ??= createQueryClient();
  return clientQueryClientSingleton;
};

export const PluginTRPCProvider = ({
  children,
  pluginContext,
  queryClient: providedQueryClient,
}: PluginTRPCProviderProps) => {
  const queryClient = providedQueryClient ?? getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient({
      links: links(pluginContext.baseUrl, pluginContext.endpoint),
    }),
  );

  return (
    <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
      {children}
    </TRPCProvider>
  );
};

export const FlowContextProvider = <Context extends object>(
  props: FlowContextProviderProps<Context> & {
    queryClient?: QueryClient;
  },
) => {
  const queryClient = props.queryClient ?? getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient({
      links: links(props.pluginContext.baseUrl, props.pluginContext.endpoint),
    }),
  );
  return (
    <ReactFlowProvider>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
          <FlowContextProviderChild {...props} queryClient={queryClient} />
        </TRPCProvider>
      </QueryClientProvider>
    </ReactFlowProvider>
  );
};

export const useFlow = <Context,>() => {
  const context = useContext(FlowEditorContext) as FlowEditorContextType<Context> | null;
  if (context === null) {
    throw new Error('useFlow must be used within a FlowContextProvider');
  }
  return context;
};

export const getTRPCPluginAPIs = <Plugin extends TRPCPlugin>(
  trpc: TRPCClient,
  name: InferTRPCPluginName<Plugin>,
) => {
  return trpc[name] as TRPCOptionsProxy<InferTRPCPluginRouter<Plugin>, DefaultFeatureFlags>;
};

export const useTRPCPluginAPIs = <Plugin extends TRPCPlugin>(name: InferTRPCPluginName<Plugin>) => {
  const trpc = useTRPC();
  const client = getTRPCPluginAPIs(trpc, name);
  return { client };
};

const links = (baseUrl: string, endpoint: string) => [
  loggerLink({
    enabled: (op) =>
      process.env.NODE_ENV === 'development' ||
      (op.direction === 'down' && op.result instanceof Error),
  }),
  splitLink({
    condition: (op) => op.type === 'subscription',
    true: httpSubscriptionLink({
      transformer: SuperJSON,
      url: endpoint,
    }),
    false: httpBatchLink({
      transformer: SuperJSON,
      url: `${baseUrl}${endpoint}`,
      headers: () => {
        const headers = new Headers();
        headers.set('x-trpc-source', 'nextjs-react');
        return headers;
      },
    }),
  }),
];
