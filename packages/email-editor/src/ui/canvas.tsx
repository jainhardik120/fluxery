import { useMemo, useState } from 'react';

import { cn } from '@hardik-jain/ui/lib/utils';

import { ALLOWED_CHILDREN, getComponentDefinition } from '../core';

import { getNodeIcon } from './component-icons';
import { setDragData } from './drag';
import { useEmailEditor } from './email-editor-context';

import type { EmailNode, EmailNodeType } from '../types';

const getNodeSummary = (node: EmailNode): string => {
  switch (node.type) {
    case 'text': {
      return node.props.content;
    }
    case 'image': {
      return node.props.src;
    }
    case 'button': {
      return `${node.props.label} -> ${node.props.href}`;
    }
    case 'spacer': {
      return `${node.props.height}px height spacer`;
    }
    case 'divider': {
      return 'Horizontal rule';
    }
    case 'section': {
      return `${node.children.length} child blocks`;
    }
    case 'row': {
      return `${node.children.length} columns`;
    }
    case 'column': {
      return `${node.children.length} child blocks`;
    }
    default: {
      const exhaustiveCheck: never = node;
      throw new Error(`Unsupported node type: ${String(exhaustiveCheck)}`);
    }
  }
};

const getAllowedChildren = (type: 'root' | EmailNode['type']): readonly EmailNodeType[] => {
  if (type === 'root' || type === 'section' || type === 'row' || type === 'column') {
    return ALLOWED_CHILDREN[type];
  }

  return [];
};

const formatAcceptedChildren = (type: 'root' | EmailNode['type']): string => {
  const accepted = getAllowedChildren(type);
  return accepted.join(', ');
};

interface CanvasNodeProps {
  activeDropParentId: string | null;
  depth: number;
  node: EmailNode;
  onDropToParent: (event: React.DragEvent<HTMLElement>, parentId: string) => void;
  onParentDragLeave: (parentId: string) => void;
  onParentDragOver: (event: React.DragEvent<HTMLElement>, parentId: string) => void;
}

const EmailCanvasNode = ({
  activeDropParentId,
  depth,
  node,
  onDropToParent,
  onParentDragLeave,
  onParentDragOver,
}: CanvasNodeProps) => {
  const { beginCanvasDrag, clearDragItem, selectedNodeId, setSelectedNodeId } = useEmailEditor();
  const definition = getComponentDefinition(node.type);
  const Icon = getNodeIcon(node.type);
  const isSelected = selectedNodeId === node.id;
  const canNestChildren = getAllowedChildren(node.type).length > 0;

  return (
    <article
      className={cn('email-editor-node', isSelected && 'email-editor-node--selected')}
      data-depth={depth}
      data-node-id={node.id}
      data-node-type={node.type}
      data-testid={`email-node-${node.type}-${node.id}`}
      draggable
      onClick={() => {
        setSelectedNodeId(node.id);
      }}
      onDragEnd={clearDragItem}
      onDragStart={(event) => {
        beginCanvasDrag(node.id);
        setDragData(event.dataTransfer, {
          source: 'canvas',
          nodeId: node.id,
        });
      }}
      role="treeitem"
      style={{ marginLeft: `${depth * 10}px` }}
    >
      <div className="email-editor-node__header">
        <div className="email-editor-node__icon" role="presentation">
          <Icon className="size-3.5" />
        </div>
        <div className="email-editor-node__meta">
          <p className="email-editor-node__title">{definition?.label ?? node.type}</p>
          <p className="email-editor-node__summary">{getNodeSummary(node)}</p>
        </div>
      </div>

      {canNestChildren ? (
        <div
          className={cn(
            'email-editor-dropzone',
            activeDropParentId === node.id && 'email-editor-dropzone--active',
          )}
          data-testid={`email-drop-${node.type}-${node.id}`}
          onDragLeave={() => {
            onParentDragLeave(node.id);
          }}
          onDragOver={(event) => {
            onParentDragOver(event, node.id);
          }}
          onDrop={(event) => {
            onDropToParent(event, node.id);
          }}
        >
          {node.children.length > 0 ? (
            <div className="email-editor-dropzone__children" role="group">
              {node.children.map((child) => {
                return (
                  <EmailCanvasNode
                    activeDropParentId={activeDropParentId}
                    depth={depth + 1}
                    key={child.id}
                    node={child}
                    onDropToParent={onDropToParent}
                    onParentDragLeave={onParentDragLeave}
                    onParentDragOver={onParentDragOver}
                  />
                );
              })}
            </div>
          ) : (
            <p className="email-editor-dropzone__hint">
              Drop one of: {formatAcceptedChildren(node.type)}
            </p>
          )}
        </div>
      ) : null}
    </article>
  );
};

export const EmailEditorCanvas = () => {
  const {
    clearDragItem,
    document,
    dragItem,
    findNode,
    insertNode,
    moveNode,
    resolveDragNodeType,
    selectedNode,
    setSelectedNodeId,
  } = useEmailEditor();
  const [activeDropParentId, setActiveDropParentId] = useState<string | null>(null);

  const selectedPath = useMemo(() => {
    return `${selectedNode.type}:${selectedNode.id}`;
  }, [selectedNode]);

  const onParentDragOver = (event: React.DragEvent<HTMLElement>, parentId: string): void => {
    const draggedNodeType = resolveDragNodeType();

    if (draggedNodeType === undefined) {
      return;
    }

    const parentNode = findNode(parentId);
    if (parentNode === undefined) {
      return;
    }

    const canDrop = getAllowedChildren(parentNode.type).includes(draggedNodeType);

    if (!canDrop) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setActiveDropParentId(parentId);
  };

  const onParentDragLeave = (parentId: string): void => {
    if (activeDropParentId === parentId) {
      setActiveDropParentId(null);
    }
  };

  const onDropToParent = (event: React.DragEvent<HTMLElement>, parentId: string): void => {
    event.preventDefault();
    event.stopPropagation();

    setActiveDropParentId(null);

    if (dragItem === null) {
      return;
    }

    if (dragItem.source === 'palette') {
      insertNode(parentId, dragItem.nodeType);
      clearDragItem();
      return;
    }

    moveNode(dragItem.nodeId, parentId);
    clearDragItem();
  };

  return (
    <section className="email-editor-canvas" data-testid="email-editor-canvas" role="tree">
      <header className="email-editor-canvas__header">
        <div>
          <p className="email-editor-canvas__eyebrow">Canvas</p>
          <h3 className="email-editor-canvas__title">Nested Email Layout</h3>
          <p className="email-editor-canvas__subtitle">Selected: {selectedPath}</p>
        </div>
      </header>

      <div
        className={cn(
          'email-editor-dropzone email-editor-dropzone--root',
          activeDropParentId === document.root.id && 'email-editor-dropzone--active',
        )}
        data-testid="email-drop-root"
        onDragLeave={() => {
          onParentDragLeave(document.root.id);
        }}
        onDragOver={(event) => {
          onParentDragOver(event, document.root.id);
        }}
        onDrop={(event) => {
          onDropToParent(event, document.root.id);
        }}
      >
        {document.root.children.length === 0 ? (
          <p className="email-editor-dropzone__hint">
            Drop one of: {formatAcceptedChildren('root')}
          </p>
        ) : (
          <div className="email-editor-dropzone__children" role="group">
            {document.root.children.map((child) => {
              return (
                <EmailCanvasNode
                  activeDropParentId={activeDropParentId}
                  depth={0}
                  key={child.id}
                  node={child}
                  onDropToParent={onDropToParent}
                  onParentDragLeave={onParentDragLeave}
                  onParentDragOver={onParentDragOver}
                />
              );
            })}
          </div>
        )}
      </div>

      <footer className="email-editor-canvas__footer">
        <button
          className="email-editor-canvas__select-root"
          onClick={() => {
            setSelectedNodeId(document.root.id);
          }}
          type="button"
        >
          Edit root canvas settings
        </button>
      </footer>
    </section>
  );
};
