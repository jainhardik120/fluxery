import { canAcceptChild, isEmailContainerType, isEmailNodeType } from './email-schema';
import { withUpdatedAt } from './email-node-factory';

import type {
  EmailDocument,
  EmailDocumentMutationResult,
  EmailNode,
  EmailNodeType,
  EmailRootNode,
  EmailStyle,
} from '../types';

type AnyNode = EmailRootNode | EmailNode;

interface NodeLookup {
  node: AnyNode;
  parent: AnyNode | null;
  index: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const findNodeLookup = (
  current: AnyNode,
  nodeId: string,
  parent: AnyNode | null,
  index: number,
): NodeLookup | undefined => {
  if (current.id === nodeId) {
    return {
      node: current,
      parent,
      index,
    };
  }

  for (const [childIndex, child] of current.children.entries()) {
    const found = findNodeLookup(child, nodeId, current, childIndex);
    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
};

const cloneDocument = (document: EmailDocument): EmailDocument => {
  return structuredClone(document);
};

const createMutationResult = (
  document: EmailDocument,
  changed: boolean,
  focusedNodeId?: string,
  error?: string,
): EmailDocumentMutationResult => {
  return {
    document: changed ? withUpdatedAt(document) : document,
    changed,
    focusedNodeId,
    error,
  };
};

const containsNodeId = (node: AnyNode, nodeId: string): boolean => {
  if (node.id === nodeId) {
    return true;
  }

  return node.children.some((child) => containsNodeId(child, nodeId));
};

const normalizeIndex = (value: number | undefined, childCount: number): number => {
  if (value === undefined) {
    return childCount;
  }

  if (value < 0) {
    return 0;
  }

  if (value > childCount) {
    return childCount;
  }

  return value;
};

export const findNodeById = (document: EmailDocument, nodeId: string): AnyNode | undefined => {
  return findNodeLookup(document.root, nodeId, null, -1)?.node;
};

export const flattenDocumentNodes = (document: EmailDocument): AnyNode[] => {
  const nodes: AnyNode[] = [];

  const visit = (node: AnyNode) => {
    nodes.push(node);
    for (const child of node.children) {
      visit(child);
    }
  };

  visit(document.root);

  return nodes;
};

export const insertNodeInDocument = (
  document: EmailDocument,
  parentId: string,
  node: EmailNode,
  index?: number,
): EmailDocumentMutationResult => {
  const nextDocument = cloneDocument(document);
  const parentLookup = findNodeLookup(nextDocument.root, parentId, null, -1);

  if (parentLookup === undefined) {
    return createMutationResult(document, false, undefined, `Parent node "${parentId}" not found.`);
  }

  if (!isEmailContainerType(parentLookup.node.type)) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Node type "${parentLookup.node.type}" cannot contain children.`,
    );
  }

  if (!canAcceptChild(parentLookup.node.type, node.type)) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Node type "${node.type}" is not allowed inside "${parentLookup.node.type}".`,
    );
  }

  const insertIndex = normalizeIndex(index, parentLookup.node.children.length);
  const insertedNode = structuredClone(node);
  parentLookup.node.children.splice(insertIndex, 0, insertedNode);

  return createMutationResult(nextDocument, true, insertedNode.id);
};

export const removeNodeFromDocument = (
  document: EmailDocument,
  nodeId: string,
): EmailDocumentMutationResult => {
  const nextDocument = cloneDocument(document);
  const lookup = findNodeLookup(nextDocument.root, nodeId, null, -1);

  if (lookup === undefined) {
    return createMutationResult(document, false, undefined, `Node "${nodeId}" not found.`);
  }

  if (lookup.parent === null) {
    return createMutationResult(document, false, undefined, 'The root node cannot be removed.');
  }

  lookup.parent.children.splice(lookup.index, 1);

  return createMutationResult(nextDocument, true, lookup.parent.id);
};

export const moveNodeInDocument = (
  document: EmailDocument,
  nodeId: string,
  targetParentId: string,
  index?: number,
): EmailDocumentMutationResult => {
  const nextDocument = cloneDocument(document);
  const sourceLookup = findNodeLookup(nextDocument.root, nodeId, null, -1);

  if (sourceLookup === undefined) {
    return createMutationResult(document, false, undefined, `Node "${nodeId}" not found.`);
  }

  if (sourceLookup.parent === null) {
    return createMutationResult(document, false, undefined, 'The root node cannot be moved.');
  }

  if (sourceLookup.node.type === 'root') {
    return createMutationResult(document, false, undefined, 'The root node cannot be moved.');
  }

  const movingNode = sourceLookup.node;

  if (nodeId === targetParentId) {
    return createMutationResult(
      document,
      false,
      undefined,
      'A node cannot be moved inside itself.',
    );
  }

  if (containsNodeId(sourceLookup.node, targetParentId)) {
    return createMutationResult(
      document,
      false,
      undefined,
      'A node cannot be moved inside one of its descendants.',
    );
  }

  const targetLookupBeforeRemoval = findNodeLookup(nextDocument.root, targetParentId, null, -1);
  if (targetLookupBeforeRemoval === undefined) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Target parent "${targetParentId}" not found.`,
    );
  }

  if (!isEmailContainerType(targetLookupBeforeRemoval.node.type)) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Node type "${targetLookupBeforeRemoval.node.type}" cannot contain children.`,
    );
  }

  if (!canAcceptChild(targetLookupBeforeRemoval.node.type, movingNode.type)) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Node type "${movingNode.type}" is not allowed inside "${targetLookupBeforeRemoval.node.type}".`,
    );
  }
  sourceLookup.parent.children.splice(sourceLookup.index, 1);

  const targetLookup = findNodeLookup(nextDocument.root, targetParentId, null, -1);
  if (targetLookup === undefined) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Target parent "${targetParentId}" not found.`,
    );
  }

  if (!isEmailContainerType(targetLookup.node.type)) {
    return createMutationResult(
      document,
      false,
      undefined,
      `Node type "${targetLookup.node.type}" cannot contain children.`,
    );
  }

  let insertIndex = normalizeIndex(index, targetLookup.node.children.length);

  if (
    sourceLookup.parent.id === targetLookup.node.id &&
    index !== undefined &&
    index > sourceLookup.index
  ) {
    insertIndex = Math.max(0, insertIndex - 1);
  }

  targetLookup.node.children.splice(insertIndex, 0, movingNode);

  return createMutationResult(nextDocument, true, movingNode.id);
};

export const updateNodeInDocument = (
  document: EmailDocument,
  nodeId: string,
  updater: (node: AnyNode) => void,
): EmailDocumentMutationResult => {
  const nextDocument = cloneDocument(document);
  const lookup = findNodeLookup(nextDocument.root, nodeId, null, -1);

  if (lookup === undefined) {
    return createMutationResult(document, false, undefined, `Node "${nodeId}" not found.`);
  }

  updater(lookup.node);

  return createMutationResult(nextDocument, true, lookup.node.id);
};

const isEmailStyle = (value: unknown): value is EmailStyle => {
  if (!isRecord(value)) {
    return false;
  }

  return Object.values(value).every((styleValue) => {
    return (
      styleValue === undefined || typeof styleValue === 'string' || typeof styleValue === 'number'
    );
  });
};

const isTextProps = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.content === 'string';
};

const isImageProps = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.src !== 'string' || typeof value.alt !== 'string') {
    return false;
  }

  const hasHref = value.href === undefined || typeof value.href === 'string';
  const hasWidth = value.width === undefined || typeof value.width === 'string';
  const hasHeight = value.height === undefined || typeof value.height === 'string';

  return hasHref && hasWidth && hasHeight;
};

const isButtonProps = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.label === 'string' && typeof value.href === 'string';
};

const isSpacerProps = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  return typeof value.height === 'number' && Number.isFinite(value.height);
};

const isPropsForNodeType = (type: EmailNodeType, value: unknown): boolean => {
  switch (type) {
    case 'section':
    case 'row':
    case 'column':
    case 'divider': {
      return isRecord(value);
    }
    case 'text': {
      return isTextProps(value);
    }
    case 'image': {
      return isImageProps(value);
    }
    case 'button': {
      return isButtonProps(value);
    }
    case 'spacer': {
      return isSpacerProps(value);
    }
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported node type: ${String(exhaustiveCheck)}`);
    }
  }
};

const isEmailNode = (value: unknown): value is EmailNode => {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.id !== 'string') {
    return false;
  }

  if (typeof value.type !== 'string' || !isEmailNodeType(value.type)) {
    return false;
  }

  if (!isPropsForNodeType(value.type, value.props)) {
    return false;
  }

  if (!isEmailStyle(value.style)) {
    return false;
  }

  if (!Array.isArray(value.children)) {
    return false;
  }

  return value.children.every((child) => isEmailNode(child));
};

const isRootProps = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.width === 'number' &&
    Number.isFinite(value.width) &&
    typeof value.backgroundColor === 'string' &&
    typeof value.fontFamily === 'string'
  );
};

const isEmailRootNode = (value: unknown): value is EmailRootNode => {
  if (!isRecord(value)) {
    return false;
  }

  if (value.type !== 'root') {
    return false;
  }

  if (typeof value.id !== 'string') {
    return false;
  }

  if (!isRootProps(value.props)) {
    return false;
  }

  if (!isEmailStyle(value.style)) {
    return false;
  }

  if (!Array.isArray(value.children)) {
    return false;
  }

  return value.children.every((child) => isEmailNode(child));
};

export const isEmailDocument = (value: unknown): value is EmailDocument => {
  if (!isRecord(value)) {
    return false;
  }

  if (value.version !== 1) {
    return false;
  }

  if (typeof value.subject !== 'string' || typeof value.previewText !== 'string') {
    return false;
  }

  if (typeof value.updatedAt !== 'string') {
    return false;
  }

  return isEmailRootNode(value.root);
};

export const parseEmailDocument = (json: string): EmailDocument => {
  const parsed = JSON.parse(json) as unknown;

  if (!isEmailDocument(parsed)) {
    throw new Error('Invalid email document JSON format.');
  }

  return parsed;
};

export const serializeEmailDocument = (document: EmailDocument, indentation = 2): string => {
  return JSON.stringify(document, null, indentation);
};
