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
} from '@xyflow/react';
import equal from 'fast-deep-equal';
import { toPng } from 'html-to-image';

import { createDagreLayout, type LayoutEngine } from './layout';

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

const defaultLayoutEngine = createDagreLayout();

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
  getTraceResult: (opts: { outputId: string }) => Promise<string>;
};

type FlowEditorContextType = {
  setType: (t: string | null) => void;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  selectedNode: string | null;
  workflowRuns?: WorkflowRun[];
  runData?: WorkflowRunData;
  onLayout: () => Promise<void>;
  exportAsImage: () => Promise<void>;
  exportAsJson: () => void;
  flow: FlowProps;
} & ContextProps;

const FlowEditorContext = createContext<FlowEditorContextType | null>(null);

type FlowContextProviderProps = {
  children: React.ReactNode;
  initialData?: WorkflowData;
  onDataChange?: (d: WorkflowData) => void;
  getRuns: (opts: { startTime: Date; workflowId: string }) => Promise<WorkflowRun[]>;
  getRunDetails: (opts: { runId: string }) => Promise<WorkflowRunData>;
  layoutEngine?: LayoutEngine;
} & ContextProps;

const RUNS_POLL_INTERVAL = 2000;
const RUNS_POLL_INTERVAL_LONG = 5000;
const RUN_POLL_INTERVAL = 400;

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
  const { screenToFlowPosition, fitView, getViewport, setViewport } = useReactFlow();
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

  const onLayout = useCallback(async () => {
    const { nodes: layoutedNodes } = await layoutEngine.layout(nodes, edges);
    setNodes([...layoutedNodes]);
  }, [nodes, edges, setNodes, layoutEngine]);

  const exportAsImage = useCallback(async () => {
    // Target the full .react-flow container so theme CSS variables and edge
    // SVGs are included in the capture.
    const flowElement = document.querySelector('.react-flow') as HTMLElement | null;
    if (flowElement === null) return;

    // Save the current viewport so we can restore it after capture.
    const previousViewport = getViewport();

    // Fit the view to show all nodes before capturing.
    await fitView({ padding: 0.2 });

    // Small delay to let the viewport transition settle.
    const SETTLE_DELAY = 100;
    await new Promise<void>((resolve) => {
      setTimeout(resolve, SETTLE_DELAY);
    });

    // Detect current theme from React Flow's color mode class.
    const isDark = flowElement.classList.contains('dark');
    const bgColor = isDark ? '#1a1a1a' : '#ffffff';

    const { width, height } = flowElement.getBoundingClientRect();

    const dataUrl = await toPng(flowElement, {
      backgroundColor: bgColor,
      width,
      height,
      style: {
        width: `${String(width)}px`,
        height: `${String(height)}px`,
      },
      // Exclude minimap, controls, and panels from the export.
      filter: (node) => {
        return !(
          node instanceof HTMLElement &&
          typeof node.className === 'string' &&
          (node.className.includes('react-flow__minimap') ||
            node.className.includes('react-flow__controls') ||
            node.className.includes('react-flow__panel'))
        );
      },
    });

    // Restore the previous viewport.
    await setViewport(previousViewport);

    const link = document.createElement('a');
    link.download = `workflow-${rest.workflowId}.png`;
    link.href = dataUrl;
    link.click();
  }, [rest.workflowId, getViewport, fitView, setViewport]);

  const exportAsJson = useCallback(() => {
    const data: WorkflowData = {
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type,
        position: node.position,
        data: node.data,
        measured: node.measured,
      })),
      edges: edges.map((edge) => ({
        source: edge.source,
        sourceHandle: edge.sourceHandle,
        target: edge.target,
        targetHandle: edge.targetHandle,
        id: edge.id,
        data: edge.data,
        type: edge.type,
        animated: edge.animated,
      })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `workflow-${rest.workflowId}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }, [nodes, edges, rest.workflowId]);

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

  const workflowDataOutputId = useMemo(
    () =>
      runData?.trace?.childrenSpans.find((span) => span.name === 'get-workflow')?.outputID ?? null,
    [runData],
  );

  const { data: rawWorkflowData } = useQuery({
    queryKey: ['workflowData', workflowDataOutputId],
    queryFn: () => {
      if (workflowDataOutputId === null) {
        return undefined;
      }
      return rest.getTraceResult({ outputId: workflowDataOutputId });
    },
    enabled: workflowDataOutputId !== null,
    refetchInterval: (data) => (data.state.data === '' ? RUN_POLL_INTERVAL : false),
  });

  const parsedData = useMemo(() => {
    if (rawWorkflowData === undefined) {
      return undefined;
    }
    try {
      const parsed = JSON.parse(rawWorkflowData) as unknown;
      if (typeof parsed === 'object' && parsed !== null && 'nodes' in parsed && 'edges' in parsed) {
        return parsed as WorkflowData;
      }
      return undefined;
    } catch {
      return undefined;
    }
  }, [rawWorkflowData]);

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
        setType: rest.selectedRunId === undefined ? setType : () => {},
        setEdges: rest.selectedRunId === undefined ? setEdges : () => {},
        selectedNode,
        runData,
        workflowRuns,
        onLayout: rest.selectedRunId === undefined ? onLayout : async () => {},
        exportAsImage,
        exportAsJson,
        flow:
          rest.selectedRunId === undefined
            ? {
                nodes,
                onNodesChange,
                edges,
                onEdgesChange,
                onConnect,
                onDragOver,
                onDrop,
                isValidConnection,
              }
            : {
                nodes: parsedData?.nodes ?? [],
                onNodesChange: () => {},
                edges: parsedData?.edges ?? [],
                onEdgesChange: () => {},
                onConnect: () => {},
                onDragOver: () => {},
                onDrop: () => {},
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
