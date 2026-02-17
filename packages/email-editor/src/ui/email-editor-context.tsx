'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  canAcceptChild,
  createDefaultEmailDocument,
  createDefaultEmailNode,
  findNodeById,
  insertNodeInDocument,
  isEmailContainerType,
  moveNodeInDocument,
  removeNodeFromDocument,
  updateNodeInDocument,
} from '../core';

import type {
  EmailDocument,
  EmailDragItem,
  EmailDocumentMutationResult,
  EmailNode,
  EmailNodeType,
  EmailRootNode,
} from '../types';

interface EmailEditorContextValue {
  document: EmailDocument;
  error?: string;
  dragItem: EmailDragItem | null;
  selectedNode: EmailRootNode | EmailNode;
  selectedNodeId: string;
  beginCanvasDrag: (nodeId: string) => void;
  beginPaletteDrag: (nodeType: EmailNodeType) => void;
  canDropNodeType: (parentId: string, nodeType: EmailNodeType) => boolean;
  clearDragItem: () => void;
  findNode: (nodeId: string) => EmailRootNode | EmailNode | undefined;
  getPreferredParentId: (nodeType: EmailNodeType) => string;
  insertNode: (parentId: string, nodeType: EmailNodeType, index?: number) => boolean;
  moveNode: (nodeId: string, targetParentId: string, index?: number) => boolean;
  removeNode: (nodeId: string) => boolean;
  resolveDragNodeType: () => EmailNodeType | undefined;
  setSelectedNodeId: (nodeId: string) => void;
  updateDocument: (updater: (document: EmailDocument) => void) => void;
  updateNode: (nodeId: string, updater: (node: EmailRootNode | EmailNode) => void) => boolean;
}

const EmailEditorContext = createContext<EmailEditorContextValue | null>(null);

interface EmailEditorProviderProps {
  children: React.ReactNode;
  initialDocument?: EmailDocument;
  onDocumentChange?: (document: EmailDocument) => void;
}

const useMutationDispatcher = ({
  setDocument,
  setError,
  setSelectedNodeId,
}: {
  setDocument: React.Dispatch<React.SetStateAction<EmailDocument>>;
  setError: React.Dispatch<React.SetStateAction<string | undefined>>;
  setSelectedNodeId: React.Dispatch<React.SetStateAction<string>>;
}) => {
  return useCallback(
    (result: EmailDocumentMutationResult): boolean => {
      if (!result.changed) {
        if (result.error !== undefined) {
          setError(result.error);
        }

        return false;
      }

      setError(undefined);
      setDocument(result.document);

      if (result.focusedNodeId !== undefined) {
        setSelectedNodeId(result.focusedNodeId);
      }

      return true;
    },
    [setDocument, setError, setSelectedNodeId],
  );
};

export const EmailEditorProvider = ({
  children,
  initialDocument,
  onDocumentChange,
}: EmailEditorProviderProps) => {
  const initialDocumentRef = useRef<EmailDocument>(initialDocument ?? createDefaultEmailDocument());
  const [document, setDocument] = useState<EmailDocument>(initialDocumentRef.current);
  const [error, setError] = useState<string | undefined>(undefined);
  const [dragItem, setDragItem] = useState<EmailDragItem | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(initialDocumentRef.current.root.id);
  const skipNextOnChangeRef = useRef(true);
  const applyMutation = useMutationDispatcher({
    setDocument,
    setError,
    setSelectedNodeId,
  });

  useEffect(() => {
    if (initialDocument === undefined) {
      return;
    }

    skipNextOnChangeRef.current = true;
    setDocument(initialDocument);
    setSelectedNodeId(initialDocument.root.id);
    setError(undefined);
  }, [initialDocument]);

  useEffect(() => {
    if (skipNextOnChangeRef.current) {
      skipNextOnChangeRef.current = false;
      return;
    }

    onDocumentChange?.(document);
  }, [document, onDocumentChange]);

  const selectedNode = useMemo(() => {
    const resolvedNode = findNodeById(document, selectedNodeId);

    return resolvedNode ?? document.root;
  }, [document, selectedNodeId]);

  const findNode = useCallback(
    (nodeId: string): EmailRootNode | EmailNode | undefined => {
      return findNodeById(document, nodeId);
    },
    [document],
  );

  const updateDocument = useCallback(
    (updater: (nextDocument: EmailDocument) => void) => {
      setDocument((currentDocument) => {
        const nextDocument = structuredClone(currentDocument);
        updater(nextDocument);

        return {
          ...nextDocument,
          updatedAt: new Date().toISOString(),
        };
      });
      setError(undefined);
    },
    [setDocument],
  );

  const updateNode = useCallback(
    (nodeId: string, updater: (node: EmailRootNode | EmailNode) => void) => {
      const result = updateNodeInDocument(document, nodeId, updater);
      return applyMutation(result);
    },
    [applyMutation, document],
  );

  const insertNode = useCallback(
    (parentId: string, nodeType: EmailNodeType, index?: number) => {
      const node = createDefaultEmailNode(nodeType);
      const result = insertNodeInDocument(document, parentId, node, index);
      return applyMutation(result);
    },
    [applyMutation, document],
  );

  const moveNode = useCallback(
    (nodeId: string, targetParentId: string, index?: number) => {
      const result = moveNodeInDocument(document, nodeId, targetParentId, index);
      return applyMutation(result);
    },
    [applyMutation, document],
  );

  const removeNode = useCallback(
    (nodeId: string) => {
      const result = removeNodeFromDocument(document, nodeId);
      return applyMutation(result);
    },
    [applyMutation, document],
  );

  const canDropNodeType = useCallback(
    (parentId: string, nodeType: EmailNodeType) => {
      const parentNode = findNodeById(document, parentId);

      if (parentNode === undefined || !isEmailContainerType(parentNode.type)) {
        return false;
      }

      return canAcceptChild(parentNode.type, nodeType);
    },
    [document],
  );

  const getPreferredParentId = useCallback(
    (nodeType: EmailNodeType): string => {
      const preferredNode = findNodeById(document, selectedNodeId);

      if (
        preferredNode !== undefined &&
        isEmailContainerType(preferredNode.type) &&
        canAcceptChild(preferredNode.type, nodeType)
      ) {
        return preferredNode.id;
      }

      return document.root.id;
    },
    [document, selectedNodeId],
  );

  const beginPaletteDrag = useCallback((nodeType: EmailNodeType) => {
    setDragItem({
      source: 'palette',
      nodeType,
    });
  }, []);

  const beginCanvasDrag = useCallback((nodeId: string) => {
    setDragItem({
      source: 'canvas',
      nodeId,
    });
  }, []);

  const clearDragItem = useCallback(() => {
    setDragItem(null);
  }, []);

  const resolveDragNodeType = useCallback((): EmailNodeType | undefined => {
    if (dragItem === null) {
      return undefined;
    }

    if (dragItem.source === 'palette') {
      return dragItem.nodeType;
    }

    const draggedNode = findNodeById(document, dragItem.nodeId);
    if (draggedNode === undefined || draggedNode.type === 'root') {
      return undefined;
    }

    return draggedNode.type;
  }, [document, dragItem]);

  const contextValue = useMemo<EmailEditorContextValue>(() => {
    return {
      document,
      error,
      dragItem,
      selectedNode,
      selectedNodeId,
      beginCanvasDrag,
      beginPaletteDrag,
      canDropNodeType,
      clearDragItem,
      findNode,
      getPreferredParentId,
      insertNode,
      moveNode,
      removeNode,
      resolveDragNodeType,
      setSelectedNodeId,
      updateDocument,
      updateNode,
    };
  }, [
    beginCanvasDrag,
    beginPaletteDrag,
    canDropNodeType,
    clearDragItem,
    document,
    dragItem,
    error,
    findNode,
    getPreferredParentId,
    insertNode,
    moveNode,
    removeNode,
    resolveDragNodeType,
    selectedNode,
    selectedNodeId,
    updateDocument,
    updateNode,
  ]);

  return <EmailEditorContext.Provider value={contextValue}>{children}</EmailEditorContext.Provider>;
};

export const useEmailEditor = (): EmailEditorContextValue => {
  const context = useContext(EmailEditorContext);

  if (context === null) {
    throw new Error('useEmailEditor must be used within an EmailEditorProvider.');
  }

  return context;
};
