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

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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

import { getLayoutEngine, type LayoutEngine } from './layout';

import type {
  Node,
  Edge,
  WorkflowData,
  WorkflowRun,
  WorkflowRunData,
  NodeSchemas,
  SpecialFields,
  NodeRunDetails,
  ExecutionContext,
} from '../types';

import { type NodeRuntime, createNodeRuntime, type NodeHandlerRegistry } from '../core/runtime';
import { validateConnection } from '../core/validation/connection-validator';

const defaultLayoutEngine = getLayoutEngine('dagre');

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

type ContextProps = {
  workflowId: string;
  nodeSchemas: NodeSchemas;
  nodeHandlers?: NodeHandlerRegistry;
  specialFields?: SpecialFields;
  selectedRunId?: string;
  runPollingEnabled?: boolean;
  setRunId: (runId: string | undefined) => void;
  getRuns: (opts: { startTime: Date; workflowId: string }) => Promise<WorkflowRun[]>;
  getRunDetails: (opts: { runId: string }) => Promise<WorkflowRunData>;
  getNodeRunDetails: (opts: { runId: string; nodeId: string }) => Promise<NodeRunDetails>;
  getTraceResult: (opts: { outputId: string }) => Promise<string>;
};

type FlowEditorContextType = {
  setType: (t: string | null) => void;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  addNode: (params: {
    type: string;
    position: { x: number; y: number };
    data: { configuration?: Record<string, unknown> | undefined | null };
  }) => string;
  selectedNode: string | null;
  workflowRuns?: WorkflowRun[];
  setWorkflowRuns: React.Dispatch<React.SetStateAction<WorkflowRun[] | undefined>>;
  runData?: WorkflowRunData;
  setRunData: React.Dispatch<React.SetStateAction<WorkflowRunData | undefined>>;
  dummyWorkflowData?: WorkflowData;
  setDummyWorkflowData: React.Dispatch<React.SetStateAction<WorkflowData | undefined>>;
  useDummyWorkflow: boolean;
  setUseDummyWorkflow: React.Dispatch<React.SetStateAction<boolean>>;
  onLayout: () => Promise<void>;
  flow: FlowProps;
  nodeRuntime: NodeRuntime<ExecutionContext>;
} & ContextProps;

const FlowEditorContext = createContext<FlowEditorContextType | null>(null);

type FlowContextProviderProps = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  layoutEngine?: LayoutEngine;
} & ContextProps;

const FlowContextProviderChild = ({
  children,
  initialData,
  onDataChange,
  layoutEngine = defaultLayoutEngine,
  ...rest
}: FlowContextProviderProps) => {
  const [type, setType] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { screenToFlowPosition } = useReactFlow();
  const skipNextOnDataChangeRef = useRef(true);
  const previousDataRef = useRef<WorkflowData | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRun[] | undefined>(undefined);
  const [runData, setRunData] = useState<WorkflowRunData | undefined>(undefined);
  const [dummyWorkflowData, setDummyWorkflowData] = useState<WorkflowData | undefined>(undefined);
  const [useDummyWorkflow, setUseDummyWorkflow] = useState(false);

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
    const normalizedNodes = nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: node.position,
      data: node.data,
      measured: node.measured,
    }));
    const normalizedEdges = edges.map((edge) => ({
      source: edge.source,
      sourceHandle: edge.sourceHandle,
      target: edge.target,
      targetHandle: edge.targetHandle,
      id: edge.id,
      data: edge.data,
      type: edge.type,
      animated: edge.animated,
    }));
    const currentData = { nodes: normalizedNodes, edges: normalizedEdges };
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
      const edgeType = params.targetHandle === 'trigger' ? 'conditionalEdge' : undefined;
      const newEdgeId = crypto.randomUUID();
      setEdges((eds) => addEdge({ ...params, type: edgeType, animated: true, id: newEdgeId }, eds));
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
  const isReadOnly = rest.selectedRunId !== undefined || useDummyWorkflow;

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
        workflowRuns,
        setWorkflowRuns,
        runData,
        setRunData,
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

const queryClient = new QueryClient();
export const FlowContextProvider = (
  props: FlowContextProviderProps & {
    queryClient?: QueryClient;
  },
) => {
  return (
    <ReactFlowProvider>
      <QueryClientProvider client={props.queryClient ?? queryClient}>
        <FlowContextProviderChild {...props} />
      </QueryClientProvider>
    </ReactFlowProvider>
  );
};

export const useFlow = () => {
  const context = useContext(FlowEditorContext);
  if (context === null) {
    throw new Error('useFlow must be used within a FlowContextProvider');
  }
  return context;
};
