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

import dagre from '@dagrejs/dagre';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { validateConnection } from '@workflow-editor/core/validation/connection-validator';
import { FunctionRunStatus } from '@workflow-editor/graphql/graphql';
import {
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  type OnConnect,
  type OnEdgesChange,
  type OnNodesChange,
  type Connection,
  ReactFlowProvider,
  Position,
} from '@xyflow/react';
import equal from 'fast-deep-equal';

import type {
  Node,
  Edge,
  WorkflowData,
  WorkflowRun,
  WorkflowRunData,
  NodeSchemas,
  SpecialFields,
  NodeRunDetails,
} from '@workflow-editor/types';

const DEFAULT_NODE_WIDTH = 172;
const DEFAULT_NODE_HEIGHT = 36;

const getLayoutedElements = (nodes: Node[], edges: Edge[]): { nodes: Node[]; edges: Edge[] } => {
  const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: 'LR', nodesep: 100, ranksep: 180 });

  nodes.forEach((node) => {
    const width = node.measured?.width ?? DEFAULT_NODE_WIDTH;
    const height = node.measured?.height ?? DEFAULT_NODE_HEIGHT;
    dagreGraph.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const newNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id) as { x: number; y: number };
    const width = node.measured?.width ?? DEFAULT_NODE_WIDTH;
    const height = node.measured?.height ?? DEFAULT_NODE_HEIGHT;
    return {
      ...node,
      targetPosition: Position.Left,
      sourcePosition: Position.Right,
      position: {
        x: nodeWithPosition.x - width / 2,
        y: nodeWithPosition.y - height / 2,
      },
    };
  });

  return { nodes: newNodes, edges };
};

type FlowProps = {
  nodes: Node[];
  onNodesChange: OnNodesChange;
  edges: Edge[];
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  onDragOver: React.DragEventHandler<HTMLDivElement>;
  onDrop: React.DragEventHandler<HTMLDivElement>;
  isValidConnection: (edge: Connection | Edge) => boolean;
};

type ContextProps = {
  workflowId: string;
  nodeSchemas: NodeSchemas;
  specialFields?: SpecialFields;
  selectedRunId?: string;
  setRunId: (runId: string | undefined) => void;
  getNodeRunDetails: (opts: { runId: string; nodeId: string }) => Promise<NodeRunDetails>;
};

type FlowEditorContextType = {
  setType: (t: string | null) => void;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  selectedNode: string | null;
  workflowRuns?: WorkflowRun[];
  runData?: WorkflowRunData;
  onLayout: () => void;
  flow: FlowProps;
} & ContextProps;

const FlowEditorContext = createContext<FlowEditorContextType | null>(null);

type FlowContextProviderProps = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  getRuns: (opts: { startTime: Date; workflowId: string }) => Promise<WorkflowRun[]>;
  getRunDetails: (opts: { runId: string }) => Promise<WorkflowRunData>;
} & ContextProps;

const RUNS_POLL_INTERVAL = 2000;
const RUNS_POLL_INTERVAL_LONG = 5000;
const RUN_POLL_INTERVAL = 400;

const FlowContextProviderChild = ({
  children,
  initialData,
  onDataChange,
  ...rest
}: FlowContextProviderProps) => {
  const [type, setType] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { screenToFlowPosition } = useReactFlow();
  const skipNextOnDataChangeRef = useRef(true);
  const previousDataRef = useRef<WorkflowData | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    if (initialData === undefined) {
      return;
    }
    if (!dataLoaded) {
      setNodes(initialData.nodes);
      setEdges(initialData.edges);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDataLoaded(true);
      previousDataRef.current = initialData;
    }
  }, [initialData, dataLoaded, setNodes, setEdges]);

  useEffect(() => {
    if (!dataLoaded) {
      return;
    }
    if (skipNextOnDataChangeRef.current) {
      skipNextOnDataChangeRef.current = false;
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
    if (previousDataRef.current !== null && equal(previousDataRef.current, currentData)) {
      return;
    }
    previousDataRef.current = currentData;
    onDataChange?.(currentData);
  }, [nodes, edges, dataLoaded, onDataChange]);

  const onConnect: OnConnect = useCallback(
    (params) => {
      const edgeType = params.targetHandle === 'trigger' ? 'conditionalEdge' : undefined;
      setEdges((eds) => addEdge({ ...params, type: edgeType, animated: true }, eds));
    },
    [setEdges],
  );

  const onDragOver: React.DragEventHandler<HTMLDivElement> = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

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
      skipNextOnDataChangeRef.current = true;
      const newNodeId = crypto.randomUUID();
      const newNode: Node = {
        id: newNodeId,
        type,
        position,
        data: { configuration: {} },
      };
      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, type, setNodes],
  );

  const isValidConnection = useCallback(
    (edge: Connection | Edge) => {
      return validateConnection(edge, nodes, edges, rest.nodeSchemas);
    },
    [edges, nodes, rest.nodeSchemas],
  );

  const selectedNode = useMemo(() => {
    return nodes.find((node) => node.selected === true)?.id ?? null;
  }, [nodes]);

  const onLayout = useCallback(() => {
    const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(nodes, edges);
    setNodes([...layoutedNodes]);
    setEdges([...layoutedEdges]);
  }, [nodes, edges, setNodes, setEdges]);

  const { data: runData } = useQuery({
    queryKey: ['runDetails', rest.selectedRunId],
    queryFn: () => rest.getRunDetails({ runId: rest.selectedRunId ?? '' }),
    enabled: rest.selectedRunId !== undefined,
    refetchInterval: (data) =>
      data.state.data?.status === FunctionRunStatus.Running ||
      data.state.data?.status === FunctionRunStatus.Queued
        ? RUN_POLL_INTERVAL
        : false,
  });

  const { data: workflowRuns } = useQuery({
    queryKey: ['runs', rest.workflowId],
    queryFn: () =>
      rest.getRuns({
        startTime: new Date(0),
        workflowId: rest.workflowId,
      }),
    refetchInterval: (data) => {
      return data.state.data?.find((run) => run.status === FunctionRunStatus.Running) !== undefined
        ? RUNS_POLL_INTERVAL
        : RUNS_POLL_INTERVAL_LONG;
    },
  });

  return (
    <FlowEditorContext.Provider
      value={{
        ...rest,
        setType,
        setEdges,
        selectedNode,
        runData,
        workflowRuns,
        onLayout,
        flow: {
          nodes,
          onNodesChange,
          edges,
          onEdgesChange,
          onConnect,
          onDragOver,
          onDrop,
          isValidConnection,
        },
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
