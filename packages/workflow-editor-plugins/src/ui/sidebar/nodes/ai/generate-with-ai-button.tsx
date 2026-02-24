import { useEffect, useRef } from 'react';

import { experimental_useObject as useObject } from '@ai-sdk/react';
import { Button } from '@hardik-jain/ui/components/button';
import { Input } from '@hardik-jain/ui/components/input';
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@hardik-jain/ui/components/popover';
import {
  createNodeRuntime,
  type Node,
  type NodeHandlerRegistry,
  type NodeSchemas,
} from '@hardik-jain/workflow-editor-core';
import { Sparkles } from 'lucide-react';
import { z } from 'zod';

import { type GenerateEdgeSchema, GenerateWorkflowSchema, type GenerateNodeSchema } from './schema';

import type { useFlow } from '@hardik-jain/workflow-editor-ui/internal/flow-context';

const DEFAULT_NODE_WIDTH = 300;

const GenerateWithAIButton = ({
  apiRoute,
  addNode,
  onConnect,
  nodeHandlers,
  nodeSchemas,
}: {
  apiRoute: string;
  addNode: (params: {
    type: string;
    position: { x: number; y: number };
    data: { configuration?: Record<string, unknown> | undefined | null };
  }) => string;
  onConnect: ReturnType<typeof useFlow>['flow']['onConnect'];
  nodeHandlers?: NodeHandlerRegistry;
  nodeSchemas: NodeSchemas;
}) => {
  const { submit, object } = useObject({
    api: `${apiRoute}/generate-workflow`,
    schema: GenerateWorkflowSchema,
  });
  const lastNodeRef = useRef<number | null>(null);
  const lastEdgeRef = useRef<number | null>(null);
  const addedNodeIds = useRef<Map<number, string> | null>(null);
  const resetRefs = () => {
    lastNodeRef.current = null;
    lastEdgeRef.current = null;
    addedNodeIds.current = null;
  };

  useEffect(() => {
    const newNodesInObject = (() => {
      if (object?.nodes === undefined) {
        return [];
      }
      const newObjects = object.nodes.slice(
        lastNodeRef.current === null ? 0 : lastNodeRef.current + 1,
        object.nodes.length,
      );
      if (newObjects.length === 0) {
        return [];
      }
      let completedObjectsCount = 0;
      for (const obj of newObjects) {
        if (obj?.completed === true) {
          completedObjectsCount += 1;
        } else {
          break;
        }
      }
      if (completedObjectsCount === 0) {
        return [];
      }
      return newObjects.slice(0, completedObjectsCount) as z.infer<typeof GenerateNodeSchema>[];
    })();
    const newEdgesInObject = (() => {
      if (object?.edges === undefined) {
        return [];
      }
      const newEdges = object.edges.slice(
        lastEdgeRef.current === null ? 0 : lastEdgeRef.current + 1,
        object.edges.length,
      );
      if (newEdges.length === 0) {
        return [];
      }
      let completedEdgesCount = 0;
      for (const edge of newEdges) {
        if (edge?.completed === true) {
          completedEdgesCount += 1;
        } else {
          break;
        }
      }
      if (completedEdgesCount === 0) {
        return [];
      }
      return newEdges.slice(0, completedEdgesCount) as z.infer<typeof GenerateEdgeSchema>[];
    })();
    if (newNodesInObject.length > 0) {
      newNodesInObject.forEach((node) => {
        const nodeSchema = nodeSchemas[node.type];
        const inputSchema = (() => {
          if (nodeSchema !== undefined) {
            return z.toJSONSchema(nodeSchema.input);
          }
          const previewNode: Node = {
            id: `__ai-preview__${node.index}__${node.type}`,
            type: node.type,
            position: { x: 0, y: 0 },
            data: { configuration: node.configuration },
          };
          const runtime = createNodeRuntime({
            nodes: [previewNode],
            edges: [],
            nodeSchemas,
            nodeHandlers,
          });
          return runtime.resolveNodeSchema(previewNode)?.input;
        })();
        const configuration = Object.entries(node.configuration).reduce<Record<string, unknown>>(
          (acc, [key, value]) => {
            const property = inputSchema?.properties?.[key] as { type?: string } | undefined;
            if (property === undefined) {
              acc[key] = value;
              return acc;
            }
            let parsedValue: unknown = value;
            if (property.type === 'number') {
              parsedValue = Number(value);
            } else if (property.type === 'boolean') {
              parsedValue = value === 'true';
            } else if (property.type === 'object') {
              try {
                parsedValue = JSON.parse(value as string);
              } catch {
                parsedValue = value;
              }
            }
            acc[key] = parsedValue;
            return acc;
          },
          {},
        );
        const newNodeId = addNode({
          type: node.type,
          position: { x: DEFAULT_NODE_WIDTH * node.index, y: 0 },
          data: { configuration: configuration },
        });
        addedNodeIds.current ??= new Map();
        addedNodeIds.current.set(node.index, newNodeId);
      });
      lastNodeRef.current = (lastNodeRef.current ?? -1) + newNodesInObject.length;
    }
    if (newEdgesInObject.length > 0) {
      newEdgesInObject.forEach((edge) => {
        const sourceId =
          typeof edge.sourceId === 'number'
            ? (addedNodeIds.current?.get(edge.sourceId) ?? null)
            : edge.sourceId;
        const targetId =
          typeof edge.targetId === 'number'
            ? (addedNodeIds.current?.get(edge.targetId) ?? null)
            : edge.targetId;
        if (sourceId === null || targetId === null) {
          return;
        }
        onConnect({
          source: sourceId,
          target: targetId,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
        });
      });
      lastEdgeRef.current = (lastEdgeRef.current ?? -1) + newEdgesInObject.length;
    }
  }, [object, addNode, onConnect, nodeHandlers, nodeSchemas]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className="w-full" variant="outline">
          <div className="flex h-full w-full items-center justify-center gap-3">
            Generate with AI <Sparkles className="size-3.5" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>Generate with AI</PopoverTitle>
        </PopoverHeader>
        <div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const description = values.get('description');
              resetRefs();
              submit({ description });
            }}
          >
            <Input name="description" placeholder="Describe the workflow you want to create..." />
            <Button className="mt-2 w-full" variant="outline">
              Generate
            </Button>
          </form>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default GenerateWithAIButton;
