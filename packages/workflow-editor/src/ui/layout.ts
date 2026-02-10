import dagre from '@dagrejs/dagre';
import { Position } from '@xyflow/react';
import { z } from 'zod';

import type { Node, Edge, NodeSchemas } from '@workflow-editor/types';
import type { ELK as ElkInstance } from 'elkjs/lib/elk-api';

const DEFAULT_NODE_WIDTH = 172;
const DEFAULT_NODE_HEIGHT = 36;

export type LayoutDirection = 'RIGHT' | 'DOWN';

export type LayoutResult = { nodes: Node[]; };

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

      return Promise.resolve({ nodes: layoutedNodes });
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
  /** Spacing between edges and nodes within layers (default 40) */
  edgeNodeBetweenLayersSpacing?: string;
  /** Node placement strategy (default "SIMPLE") */
  nodePlacementStrategy?: string;
  /** Node schemas used to derive deterministic, ordered ports */
  nodeSchemas?: NodeSchemas;
}

export const createElkLayout = (options: ElkOptions = {}): LayoutEngine => {
  const {
    algorithm = 'layered',
    nodeNodeSpacing = '100',
    layerSpacing = '150',
    nodePlacementStrategy = 'SIMPLE',
    nodeSchemas,
  } = options;

  const EVENT_HANDLE_SEP = '###';

  /**
   * Build an ordered list of target and source handle IDs for a node by
   * reading its schema. The order matches what the UI renders:
   *   targets: "trigger", then each input property
   *   sources: each output property, then each event's output properties
   *
   * When nodeSchemas is not provided we fall back to deriving ports from
   * edges (unordered).
   */
  const getSchemaHandles = (
    nodeType: string | undefined,
  ): { targetHandles: string[]; sourceHandles: string[] } | null => {
    if (nodeSchemas === undefined || nodeType === undefined) return null;
    const schema = nodeSchemas[nodeType];
    if (schema === undefined) return null;

    const inputJson = z.toJSONSchema(schema.input);
    const outputJson = z.toJSONSchema(schema.output);

    const targetHandles: string[] = [
      'trigger',
      ...Object.keys((inputJson.properties as Record<string, unknown> | undefined) ?? {}),
    ];

    const sourceHandles: string[] = [
      ...Object.keys((outputJson.properties as Record<string, unknown> | undefined) ?? {}),
    ];

    if (schema.events !== undefined) {
      for (const [eventName, eventSchema] of Object.entries(schema.events)) {
        const eventJson = z.toJSONSchema(eventSchema.data);
        for (const propName of Object.keys(
          (eventJson.properties as Record<string, unknown> | undefined) ?? {},
        )) {
          sourceHandles.push(`${eventName}${EVENT_HANDLE_SEP}${propName}`);
        }
      }
    }

    return { targetHandles, sourceHandles };
  };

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

      const sourceSide = isHorizontal ? 'EAST' : 'SOUTH';
      const targetSide = isHorizontal ? 'WEST' : 'NORTH';

      // Namespace a handle ID with its owning node so that identically-named
      // handles on different nodes (e.g. "timestamp") don't collide in ELK.
      const PORT_SEP = ':::';
      const portId = (nodeId: string, handleId: string) => `${nodeId}${PORT_SEP}${handleId}`;

      // Build per-node port lists from edges so ELK knows about handle
      // positions and can route edges without collisions.
      const nodeTargetPorts = new Map<string, Set<string>>();
      const nodeSourcePorts = new Map<string, Set<string>>();

      for (const edge of edges) {
        const srcHandle = edge.sourceHandle ?? edge.source;
        const tgtHandle = edge.targetHandle ?? edge.target;

        const srcSet = nodeSourcePorts.get(edge.source) ?? new Set<string>();
        srcSet.add(srcHandle);
        nodeSourcePorts.set(edge.source, srcSet);

        const tgtSet = nodeTargetPorts.get(edge.target) ?? new Set<string>();
        tgtSet.add(tgtHandle);
        nodeTargetPorts.set(edge.target, tgtSet);
      }

      const graph = {
        id: 'root',
        layoutOptions: {
          'elk.algorithm': algorithm,
          'elk.direction': direction,
          'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
          'elk.spacing.nodeNode': nodeNodeSpacing,
          'elk.layered.nodePlacement.strategy': nodePlacementStrategy,
        },
        children: nodes.map((node) => {
          const schemaHandles = getSchemaHandles(node.type);

          let targetPorts: { id: string; properties: Record<string, string> }[];
          let sourcePorts: { id: string; properties: Record<string, string> }[];

          if (schemaHandles !== null) {
            targetPorts = schemaHandles.targetHandles.map((handle) => ({
              id: portId(node.id, handle),
              properties: { 'org.eclipse.elk.port.side': targetSide },
            }));
            sourcePorts = schemaHandles.sourceHandles.map((handle) => ({
              id: portId(node.id, handle),
              properties: { 'org.eclipse.elk.port.side': sourceSide },
            }));
          } else {
            targetPorts = [...(nodeTargetPorts.get(node.id) ?? [])].map((handle) => ({
              id: portId(node.id, handle),
              properties: { 'org.eclipse.elk.port.side': targetSide },
            }));
            sourcePorts = [...(nodeSourcePorts.get(node.id) ?? [])].map((handle) => ({
              id: portId(node.id, handle),
              properties: { 'org.eclipse.elk.port.side': sourceSide },
            }));
          }

          return {
            id: node.id,
            width: node.measured?.width ?? DEFAULT_NODE_WIDTH,
            height: node.measured?.height ?? DEFAULT_NODE_HEIGHT,
            properties: {
              'org.eclipse.elk.portConstraints': 'FIXED_ORDER',
            },
            // Include a fallback port namespaced with the node id for edges without handles.
            ports: [{ id: portId(node.id, node.id) }, ...targetPorts, ...sourcePorts],
          };
        }),
        edges: edges.map((edge) => ({
          id: edge.id,
          sources: [portId(edge.source, edge.sourceHandle ?? edge.source)],
          targets: [portId(edge.target, edge.targetHandle ?? edge.target)],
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

      return { nodes: layoutedNodes };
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
