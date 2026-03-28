import equal from 'fast-deep-equal';

import type {
  JsonSerializable,
  Node,
  NodeHandlerRegistry,
  WorkflowData,
  NodeMutationCallbackContext,
} from '@fluxery/core';

type NodeMutation =
  | {
      type: 'added';
      node: Node;
    }
  | {
      type: 'removed';
      node: Node;
    }
  | {
      type: 'updated';
      node: Node;
      previousNode: Node;
    };

export const getNodeMutations = (
  previousWorkflowData: WorkflowData,
  currentWorkflowData: WorkflowData,
): NodeMutation[] => {
  const previousNodesById = new Map(previousWorkflowData.nodes.map((node) => [node.id, node]));
  const currentNodesById = new Map(currentWorkflowData.nodes.map((node) => [node.id, node]));
  const mutations: NodeMutation[] = [];

  for (const previousNode of previousWorkflowData.nodes) {
    const currentNode = currentNodesById.get(previousNode.id);
    if (currentNode === undefined || previousNode.type !== currentNode.type) {
      mutations.push({
        type: 'removed',
        node: previousNode,
      });
    }
  }

  for (const currentNode of currentWorkflowData.nodes) {
    const previousNode = previousNodesById.get(currentNode.id);
    if (previousNode === undefined || previousNode.type !== currentNode.type) {
      mutations.push({
        type: 'added',
        node: currentNode,
      });
      continue;
    }
    if (!equal(previousNode.data, currentNode.data)) {
      mutations.push({
        type: 'updated',
        node: currentNode,
        previousNode,
      });
    }
  }

  return mutations;
};

export const dispatchNodeMutationCallbacks = async <
  Context,
  ExtraContext extends JsonSerializable = JsonSerializable,
>({
  nodeHandlers,
  ...rest
}: {
  nodeHandlers?: NodeHandlerRegistry<Context>;
} & NodeMutationCallbackContext<ExtraContext>): Promise<void> => {
  if (nodeHandlers === undefined) {
    return;
  }

  const mutations = getNodeMutations(rest.previousWorkflowData, rest.currentWorkflowData);
  if (mutations.length === 0) {
    return;
  }

  for (const mutation of mutations) {
    if (mutation.node.type === undefined) {
      continue;
    }

    const handler = nodeHandlers[mutation.node.type];
    if (handler === undefined) {
      continue;
    }

    if (mutation.type === 'added') {
      await handler.onNodeAdded({
        ...rest,
        node: mutation.node,
      });
      continue;
    }

    if (mutation.type === 'removed') {
      await handler.onNodeRemoved({
        ...rest,
        node: mutation.node,
      });
      continue;
    }

    await handler.onNodeUpdated({
      ...rest,
      node: mutation.node,
      previousNode: mutation.previousNode,
    });
  }
};
