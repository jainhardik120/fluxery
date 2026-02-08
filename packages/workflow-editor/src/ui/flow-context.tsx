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
import { validateConnection } from '@workflow-editor/core/validation/connection-validator';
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

type FlowEditorContextType = {
  setType: (t: string | null) => void;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  selectedNode: string | null;
  workflowId: string;
  workflowRuns?: WorkflowRun[];
  runData?: WorkflowRunData;
  flow: FlowProps;
  selectedRunId?: string;
  setRunId: (runId: string | undefined) => void;
  nodeSchemas: NodeSchemas;
  specialFields: SpecialFields;
  getNodeRunDetails: (runId: string, nodeId: string) => Promise<NodeRunDetails>;
};

const FlowEditorContext = createContext<FlowEditorContextType | null>(null);

type FlowContextProviderProps = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  workflowId: string;
  workflowRuns?: WorkflowRun[];
  runData?: WorkflowRunData;
  nodeSchemas: NodeSchemas;
  specialFields?: SpecialFields;
  getNodeRunDetails: (runId: string, nodeId: string) => Promise<NodeRunDetails>;
  selectedRunId?: string;
  setRunId: (runId: string | undefined) => void;
};

const FlowContextProviderChild = ({
  children,
  initialData,
  onDataChange,
  workflowId,
  workflowRuns,
  runData,
  nodeSchemas,
  specialFields = {},
  getNodeRunDetails,
  setRunId,
  selectedRunId,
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
      return validateConnection(edge, nodes, edges, nodeSchemas);
    },
    [edges, nodes, nodeSchemas],
  );

  const selectedNode = useMemo(() => {
    return nodes.find((node) => node.selected === true)?.id ?? null;
  }, [nodes]);

  return (
    <FlowEditorContext.Provider
      value={{
        setType,
        setEdges,
        selectedNode,
        workflowId,
        workflowRuns,
        runData,
        nodeSchemas,
        specialFields,
        selectedRunId,
        setRunId,
        getNodeRunDetails,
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
