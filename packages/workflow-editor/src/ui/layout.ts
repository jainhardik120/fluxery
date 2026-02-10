import dagre from '@dagrejs/dagre';
import { Position } from '@xyflow/react';

import type { Node, Edge } from '@workflow-editor/types';
import type { ELK as ElkInstance } from 'elkjs/lib/elk-api';

const DEFAULT_NODE_WIDTH = 172;
const DEFAULT_NODE_HEIGHT = 36;

export type LayoutDirection = 'RIGHT' | 'DOWN';

export type LayoutResult = { nodes: Node[]; edges: Edge[] };

export interface LayoutEngine {
  layout: (
    nodes: Node[],
    edges: Edge[],
    direction?: LayoutDirection,
  ) => Promise<LayoutResult>;
}

export interface DagreOptions {
  /** Space between nodes on the same rank (default 100) */
  nodesep?: number;
  /** Space between ranks (default 180) */
  ranksep?: number;
}

export const createDagreLayout = (options: DagreOptions = {}): LayoutEngine => {
  const { nodesep = 100, ranksep = 180 } = options;

  return {
    layout: (nodes, edges, direction: LayoutDirection = 'RIGHT') => {
      const rankdir = direction === 'RIGHT' ? 'LR' : 'TB';
      const isHorizontal = direction === 'RIGHT';

      const dagreGraph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
      dagreGraph.setGraph({ rankdir, nodesep, ranksep });

      nodes.forEach((node) => {
        const width = node.measured?.width ?? DEFAULT_NODE_WIDTH;
        const height = node.measured?.height ?? DEFAULT_NODE_HEIGHT;
        dagreGraph.setNode(node.id, { width, height });
      });

      edges.forEach((edge) => {
        dagreGraph.setEdge(edge.source, edge.target);
      });

      dagre.layout(dagreGraph);

      const layoutedNodes = nodes.map((node) => {
        const pos = dagreGraph.node(node.id) as { x: number; y: number };
        const width = node.measured?.width ?? DEFAULT_NODE_WIDTH;
        const height = node.measured?.height ?? DEFAULT_NODE_HEIGHT;
        return {
          ...node,
          targetPosition: isHorizontal ? Position.Left : Position.Top,
          sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
          position: {
            x: pos.x - width / 2,
            y: pos.y - height / 2,
          },
        };
      });

      return Promise.resolve({ nodes: layoutedNodes, edges });
    },
  };
};

export interface ElkOptions {
  /** ELK algorithm (default "layered") */
  algorithm?: string;
  /** Space between nodes on the same layer (default 80) */
  nodeNodeSpacing?: string;
  /** Space between layers (default 100) */
  layerSpacing?: string;
}

export const createElkLayout = (options: ElkOptions = {}): LayoutEngine => {
  const {
    algorithm = 'layered',
    nodeNodeSpacing = '80',
    layerSpacing = '100',
  } = options;

  // Lazy-load ELK so it's only imported when actually used.
  let elkInstance: ElkInstance | null = null;

  const getElk = async (): Promise<ElkInstance> => {
    if (elkInstance !== null) return elkInstance;
    const ELK = (await import('elkjs/lib/elk.bundled')).default;
    elkInstance = new ELK();
    return elkInstance;
  };

  return {
    layout: async (nodes, edges, direction: LayoutDirection = 'RIGHT') => {
      const elk = await getElk();
      const isHorizontal = direction === 'RIGHT';

      const graph = {
        id: 'root',
        layoutOptions: {
          'elk.algorithm': algorithm,
          'elk.direction': direction,
          'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
          'elk.spacing.nodeNode': nodeNodeSpacing,
        },
        children: nodes.map((node) => ({
          id: node.id,
          width: node.measured?.width ?? DEFAULT_NODE_WIDTH,
          height: node.measured?.height ?? DEFAULT_NODE_HEIGHT,
        })),
        edges: edges.map((edge) => ({
          id: edge.id,
          sources: [edge.source],
          targets: [edge.target],
        })),
      };

      const layoutedGraph = await elk.layout(graph);

      const positionMap = new Map<string, { x: number; y: number }>();
      for (const child of layoutedGraph.children ?? []) {
        positionMap.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
      }

      const layoutedNodes = nodes.map((node) => {
        const pos = positionMap.get(node.id) ?? { x: 0, y: 0 };
        return {
          ...node,
          targetPosition: isHorizontal ? Position.Left : Position.Top,
          sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
          position: pos,
        };
      });

      return { nodes: layoutedNodes, edges };
    },
  };
};

export const getLayoutEngine = (name: 'dagre' | 'elk', options?: DagreOptions | ElkOptions): LayoutEngine => {
  switch (name) {
    case 'dagre':
      return createDagreLayout(options as DagreOptions);
    case 'elk':
      return createElkLayout(options as ElkOptions);
  }
};
