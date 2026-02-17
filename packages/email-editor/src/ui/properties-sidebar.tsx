import { Input } from '@hardik-jain/ui/components/input';
import { Textarea } from '@hardik-jain/ui/components/textarea';
import { cn } from '@hardik-jain/ui/lib/utils';
import { Trash2 } from 'lucide-react';

import { getComponentDefinition } from '../core';

import { useEmailEditor } from './email-editor-context';

import type { EmailNode } from '../types';

const textAlignValues = ['left', 'center', 'right'] as const;

const normalizeStyleValue = (value: string): string | undefined => {
  const trimmedValue = value.trim();

  if (trimmedValue === '') {
    return undefined;
  }

  return trimmedValue;
};

const parseNumber = (value: string, fallbackValue: number): number => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed)) {
    return fallbackValue;
  }

  return parsed;
};

const PropertyField = ({ children, label }: { children: React.ReactNode; label: string }) => {
  return (
    <label className="email-editor-properties__field">
      <span className="email-editor-properties__label">{label}</span>
      {children}
    </label>
  );
};

const NodeSpecificFields = ({ node }: { node: EmailNode }) => {
  const { updateNode } = useEmailEditor();

  if (node.type === 'text') {
    return (
      <PropertyField label="Text Content">
        <Textarea
          aria-label="Text Content"
          onChange={(event) => {
            updateNode(node.id, (selectedNode) => {
              if (selectedNode.type === 'text') {
                selectedNode.props.content = event.target.value;
              }
            });
          }}
          rows={4}
          value={node.props.content}
        />
      </PropertyField>
    );
  }

  if (node.type === 'image') {
    return (
      <>
        <PropertyField label="Image URL">
          <Input
            aria-label="Image URL"
            onChange={(event) => {
              updateNode(node.id, (selectedNode) => {
                if (selectedNode.type === 'image') {
                  selectedNode.props.src = event.target.value;
                }
              });
            }}
            value={node.props.src}
          />
        </PropertyField>

        <PropertyField label="Alt Text">
          <Input
            aria-label="Alt Text"
            onChange={(event) => {
              updateNode(node.id, (selectedNode) => {
                if (selectedNode.type === 'image') {
                  selectedNode.props.alt = event.target.value;
                }
              });
            }}
            value={node.props.alt}
          />
        </PropertyField>

        <PropertyField label="Link URL">
          <Input
            aria-label="Link URL"
            onChange={(event) => {
              updateNode(node.id, (selectedNode) => {
                if (selectedNode.type === 'image') {
                  selectedNode.props.href = normalizeStyleValue(event.target.value);
                }
              });
            }}
            value={node.props.href ?? ''}
          />
        </PropertyField>
      </>
    );
  }

  if (node.type === 'button') {
    return (
      <>
        <PropertyField label="Button Label">
          <Input
            aria-label="Button Label"
            onChange={(event) => {
              updateNode(node.id, (selectedNode) => {
                if (selectedNode.type === 'button') {
                  selectedNode.props.label = event.target.value;
                }
              });
            }}
            value={node.props.label}
          />
        </PropertyField>

        <PropertyField label="Button URL">
          <Input
            aria-label="Button URL"
            onChange={(event) => {
              updateNode(node.id, (selectedNode) => {
                if (selectedNode.type === 'button') {
                  selectedNode.props.href = event.target.value;
                }
              });
            }}
            value={node.props.href}
          />
        </PropertyField>
      </>
    );
  }

  if (node.type === 'spacer') {
    return (
      <PropertyField label="Height (px)">
        <Input
          aria-label="Height (px)"
          min={0}
          onChange={(event) => {
            updateNode(node.id, (selectedNode) => {
              if (selectedNode.type === 'spacer') {
                selectedNode.props.height = parseNumber(
                  event.target.value,
                  selectedNode.props.height,
                );
              }
            });
          }}
          step={1}
          type="number"
          value={node.props.height}
        />
      </PropertyField>
    );
  }

  return null;
};

const StyleFields = ({ nodeId, style }: { nodeId: string; style: Record<string, unknown> }) => {
  const { updateNode } = useEmailEditor();

  const updateStyle = (property: string, value: string) => {
    updateNode(nodeId, (node) => {
      const nextValue = normalizeStyleValue(value);

      if (nextValue === undefined) {
        delete node.style[property];
        return;
      }

      node.style[property] = nextValue;
    });
  };

  return (
    <>
      <PropertyField label="Background Color">
        <Input
          aria-label="Background Color"
          onChange={(event) => {
            updateStyle('backgroundColor', event.target.value);
          }}
          placeholder="#ffffff"
          value={typeof style.backgroundColor === 'string' ? style.backgroundColor : ''}
        />
      </PropertyField>

      <PropertyField label="Text Color">
        <Input
          aria-label="Text Color"
          onChange={(event) => {
            updateStyle('color', event.target.value);
          }}
          placeholder="#111827"
          value={typeof style.color === 'string' ? style.color : ''}
        />
      </PropertyField>

      <PropertyField label="Padding">
        <Input
          aria-label="Padding"
          onChange={(event) => {
            updateStyle('padding', event.target.value);
          }}
          placeholder="16px"
          value={typeof style.padding === 'string' ? style.padding : ''}
        />
      </PropertyField>

      <PropertyField label="Margin">
        <Input
          aria-label="Margin"
          onChange={(event) => {
            updateStyle('margin', event.target.value);
          }}
          placeholder="0 0 16px"
          value={typeof style.margin === 'string' ? style.margin : ''}
        />
      </PropertyField>

      <PropertyField label="Border Radius">
        <Input
          aria-label="Border Radius"
          onChange={(event) => {
            updateStyle('borderRadius', event.target.value);
          }}
          placeholder="8px"
          value={typeof style.borderRadius === 'string' ? style.borderRadius : ''}
        />
      </PropertyField>

      <PropertyField label="Font Size">
        <Input
          aria-label="Font Size"
          onChange={(event) => {
            updateStyle('fontSize', event.target.value);
          }}
          placeholder="16px"
          value={typeof style.fontSize === 'string' ? style.fontSize : ''}
        />
      </PropertyField>

      <PropertyField label="Text Align">
        <select
          aria-label="Text Align"
          className="email-editor-properties__select"
          onChange={(event) => {
            updateStyle('textAlign', event.target.value);
          }}
          value={typeof style.textAlign === 'string' ? style.textAlign : ''}
        >
          <option value="">Default</option>
          {textAlignValues.map((value) => {
            return (
              <option key={value} value={value}>
                {value}
              </option>
            );
          })}
        </select>
      </PropertyField>
    </>
  );
};

export const EmailEditorPropertiesSidebar = () => {
  const { document, error, removeNode, selectedNode, updateDocument, updateNode } =
    useEmailEditor();
  const isRootSelected = selectedNode.type === 'root';
  const selectedDefinition =
    selectedNode.type === 'root' ? undefined : getComponentDefinition(selectedNode.type);

  return (
    <aside className="email-editor-sidebar email-editor-sidebar--right">
      <div className="email-editor-sidebar__header">
        <p className="email-editor-sidebar__eyebrow">Properties</p>
        <h2 className="email-editor-sidebar__title">
          {isRootSelected ? 'Email Root' : (selectedDefinition?.label ?? 'Component')}
        </h2>
        <p className="email-editor-sidebar__subtitle">ID: {selectedNode.id}</p>
      </div>

      {error !== undefined ? (
        <div className="email-editor-properties__error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="email-editor-sidebar__scroll">
        <section className="email-editor-properties__section">
          <h3 className="email-editor-properties__section-title">Email Settings</h3>

          <PropertyField label="Subject">
            <Input
              aria-label="Subject"
              onChange={(event) => {
                updateDocument((nextDocument) => {
                  nextDocument.subject = event.target.value;
                });
              }}
              value={document.subject}
            />
          </PropertyField>

          <PropertyField label="Preview Text">
            <Textarea
              aria-label="Preview Text"
              onChange={(event) => {
                updateDocument((nextDocument) => {
                  nextDocument.previewText = event.target.value;
                });
              }}
              rows={3}
              value={document.previewText}
            />
          </PropertyField>
        </section>

        {isRootSelected ? (
          <section className="email-editor-properties__section">
            <h3 className="email-editor-properties__section-title">Root Container</h3>

            <PropertyField label="Width (px)">
              <Input
                aria-label="Width (px)"
                min={320}
                onChange={(event) => {
                  updateNode(selectedNode.id, (node) => {
                    if (node.type === 'root') {
                      node.props.width = parseNumber(event.target.value, node.props.width);
                    }
                  });
                }}
                step={1}
                type="number"
                value={selectedNode.props.width}
              />
            </PropertyField>

            <PropertyField label="Body Background">
              <Input
                aria-label="Body Background"
                onChange={(event) => {
                  updateNode(selectedNode.id, (node) => {
                    if (node.type === 'root') {
                      node.props.backgroundColor = event.target.value;
                    }
                  });
                }}
                value={selectedNode.props.backgroundColor}
              />
            </PropertyField>

            <PropertyField label="Font Family">
              <Input
                aria-label="Font Family"
                onChange={(event) => {
                  updateNode(selectedNode.id, (node) => {
                    if (node.type === 'root') {
                      node.props.fontFamily = event.target.value;
                    }
                  });
                }}
                value={selectedNode.props.fontFamily}
              />
            </PropertyField>
          </section>
        ) : (
          <section className="email-editor-properties__section">
            <h3 className="email-editor-properties__section-title">Content</h3>
            <NodeSpecificFields node={selectedNode} />
          </section>
        )}

        <section className="email-editor-properties__section">
          <h3 className="email-editor-properties__section-title">Style</h3>
          <StyleFields nodeId={selectedNode.id} style={selectedNode.style} />
        </section>
      </div>

      {!isRootSelected ? (
        <div className="email-editor-properties__footer">
          <button
            className={cn('email-editor-properties__delete-button')}
            onClick={() => {
              removeNode(selectedNode.id);
            }}
            type="button"
          >
            <Trash2 className="size-4" />
            Delete Component
          </button>
        </div>
      ) : null}
    </aside>
  );
};
