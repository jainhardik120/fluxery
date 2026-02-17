import { useMemo, useState } from 'react';

import { Input } from '@hardik-jain/ui/components/input';
import { Plus } from 'lucide-react';

import { groupComponentDefinitions } from '../core';

import { getNodeIcon } from './component-icons';
import { setDragData } from './drag';
import { useEmailEditor } from './email-editor-context';

import type { EmailComponentDefinition } from '../types';

const filterDefinitions = (
  definitions: readonly EmailComponentDefinition[],
  query: string,
): EmailComponentDefinition[] => {
  const normalizedQuery = query.trim().toLowerCase();

  if (normalizedQuery === '') {
    return [...definitions];
  }

  return definitions.filter((definition) => {
    const normalizedLabel = definition.label.toLowerCase();
    const normalizedDescription = definition.description.toLowerCase();

    return (
      normalizedLabel.includes(normalizedQuery) || normalizedDescription.includes(normalizedQuery)
    );
  });
};

const PaletteCard = ({ definition }: { definition: EmailComponentDefinition }) => {
  const { beginPaletteDrag, clearDragItem, getPreferredParentId, insertNode } = useEmailEditor();
  const Icon = getNodeIcon(definition.type);

  return (
    <button
      aria-label={`Drag ${definition.label}`}
      className="email-editor-palette-card"
      data-testid={`palette-item-${definition.type}`}
      draggable
      onClick={() => {
        const parentId = getPreferredParentId(definition.type);
        insertNode(parentId, definition.type);
      }}
      onDragEnd={clearDragItem}
      onDragStart={(event) => {
        beginPaletteDrag(definition.type);
        setDragData(event.dataTransfer, {
          source: 'palette',
          nodeType: definition.type,
        });
      }}
      type="button"
    >
      <span className="email-editor-palette-card__icon">
        <Icon className="size-4" />
      </span>
      <span className="email-editor-palette-card__copy">
        <span className="email-editor-palette-card__title">{definition.label}</span>
        <span className="email-editor-palette-card__description">{definition.description}</span>
      </span>
      <span className="email-editor-palette-card__add">
        <Plus className="size-3.5" />
      </span>
    </button>
  );
};

const PaletteSection = ({
  title,
  definitions,
}: {
  title: string;
  definitions: readonly EmailComponentDefinition[];
}) => {
  if (definitions.length === 0) {
    return null;
  }

  return (
    <section className="email-editor-palette-section">
      <header className="email-editor-palette-section__header">{title}</header>
      <div className="email-editor-palette-section__items">
        {definitions.map((definition) => {
          return <PaletteCard definition={definition} key={definition.type} />;
        })}
      </div>
    </section>
  );
};

export const EmailEditorPaletteSidebar = () => {
  const [query, setQuery] = useState('');

  const { layout, content } = useMemo(() => groupComponentDefinitions(), []);

  const filteredLayout = useMemo(() => {
    return filterDefinitions(layout, query);
  }, [layout, query]);

  const filteredContent = useMemo(() => {
    return filterDefinitions(content, query);
  }, [content, query]);

  return (
    <aside className="email-editor-sidebar email-editor-sidebar--left">
      <div className="email-editor-sidebar__header">
        <p className="email-editor-sidebar__eyebrow">Library</p>
        <h2 className="email-editor-sidebar__title">Email Blocks</h2>
        <p className="email-editor-sidebar__subtitle">
          Drag blocks into the canvas or click to add to the selected container.
        </p>
      </div>

      <div className="email-editor-sidebar__search">
        <Input
          aria-label="Search email blocks"
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          placeholder="Search blocks"
          value={query}
        />
      </div>

      <div className="email-editor-sidebar__scroll">
        <PaletteSection definitions={filteredLayout} title="Layout" />
        <PaletteSection definitions={filteredContent} title="Content" />
      </div>
    </aside>
  );
};
