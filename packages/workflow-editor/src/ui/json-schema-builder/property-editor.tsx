'use client';

import { useState } from 'react';

import { Button } from '@workspace/ui/components/button';
import { Checkbox } from '@workspace/ui/components/checkbox';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { cn } from '@workspace/ui/lib/utils';
import { ChevronDown, ChevronRight, GripVertical, Plus, Trash2 } from 'lucide-react';

import { SchemaDefinitionEditor } from './schema-definition-editor';
import { createDefaultProperty, type PropertyDescriptor, type SchemaDefinition } from './types';

// ---------------------------------------------------------------------------
// PropertyRow — a single property in an object
// ---------------------------------------------------------------------------

const PropertyRow = ({
  property,
  onChange,
  onRemove,
  depth,
}: {
  property: PropertyDescriptor;
  onChange: (property: PropertyDescriptor) => void;
  onRemove: () => void;
  depth: number;
}) => {
  const [expanded, setExpanded] = useState(true);
  const hasNestedContent =
    property.schema.type === 'object' ||
    property.schema.type === 'array' ||
    property.schema.type === 'union' ||
    property.schema.type === 'enum' ||
    property.schema.type === 'literal';

  const updateSchema = (schema: SchemaDefinition) => {
    onChange({ ...property, schema });
  };

  return (
    <div className={cn('border-input rounded-md border', depth > 0 && 'border-muted')}>
      {/* Header row */}
      <div className="bg-muted/30 flex items-center gap-1.5 rounded-t-md px-2 py-1.5">
        <GripVertical className="text-muted-foreground h-3.5 w-3.5 shrink-0 cursor-grab" />

        {hasNestedContent ? (
          <button
            className="text-muted-foreground hover:text-foreground shrink-0 p-0.5"
            type="button"
            onClick={() => {
              setExpanded(!expanded);
            }}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <div className="w-[18px] shrink-0" />
        )}

        {/* Property name */}
        <Input
          className="h-7 flex-1 font-mono text-xs"
          placeholder="property name"
          value={property.name}
          onChange={(e) => {
            onChange({ ...property, name: e.target.value });
          }}
        />

        {/* Type selector */}
        <div className="shrink-0">
          <SchemaDefinitionEditor depth={depth} value={property.schema} onChange={updateSchema} />
        </div>

        {/* Required toggle */}
        <div className="flex shrink-0 items-center gap-1">
          <Checkbox
            checked={property.required}
            className="h-3.5 w-3.5"
            onCheckedChange={(checked) => {
              onChange({ ...property, required: checked === true });
            }}
          />
          <Label className="text-muted-foreground cursor-pointer text-[10px]">req</Label>
        </div>

        {/* Nullable toggle */}
        <div className="flex shrink-0 items-center gap-1">
          <Checkbox
            checked={property.nullable}
            className="h-3.5 w-3.5"
            onCheckedChange={(checked) => {
              onChange({ ...property, nullable: checked === true });
            }}
          />
          <Label className="text-muted-foreground cursor-pointer text-[10px]">null</Label>
        </div>

        {/* Delete button */}
        <Button
          className="h-7 w-7 shrink-0 p-0"
          size="sm"
          type="button"
          variant="ghost"
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Nested content (expanded) */}
      {expanded && hasNestedContent ? (
        <div className="space-y-2 px-3 py-2">
          {property.schema.type === 'object' && (
            <PropertyListEditor
              depth={depth + 1}
              properties={property.schema.properties}
              onChange={(properties) => {
                updateSchema({ type: 'object', properties });
              }}
            />
          )}

          {property.schema.type === 'array' && (
            <div className="border-input ml-1 space-y-1.5 border-l pl-3">
              <span className="text-muted-foreground text-xs font-medium">Array items</span>
              <SchemaDefinitionEditor
                depth={depth + 1}
                value={property.schema.items}
                onChange={(items) => {
                  updateSchema({ type: 'array', items });
                }}
              />
              {/* If array items are objects, allow editing their properties */}
              {property.schema.items.type === 'object' && (
                <PropertyListEditor
                  depth={depth + 2}
                  properties={property.schema.items.properties}
                  onChange={(properties) => {
                    updateSchema({
                      type: 'array',
                      items: { type: 'object', properties },
                    });
                  }}
                />
              )}
            </div>
          )}

          {/* Enum, literal, and union editors are inline in SchemaDefinitionEditor */}
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// PropertyListEditor — editable list of properties (object fields)
// ---------------------------------------------------------------------------

export const PropertyListEditor = ({
  properties,
  onChange,
  depth = 0,
}: {
  properties: PropertyDescriptor[];
  onChange: (properties: PropertyDescriptor[]) => void;
  depth?: number;
}) => {
  const updateProperty = (index: number, updated: PropertyDescriptor) => {
    const next = [...properties];
    next[index] = updated;
    onChange(next);
  };

  const removeProperty = (index: number) => {
    onChange(properties.filter((_, i) => i !== index));
  };

  const addProperty = () => {
    const existingNames = new Set(properties.map((p) => p.name));
    let name = 'newProperty';
    let counter = 1;
    while (existingNames.has(name)) {
      name = `newProperty${counter}`;
      counter++;
    }
    onChange([...properties, createDefaultProperty(name)]);
  };

  return (
    <div className="space-y-2">
      {properties.length === 0 ? (
        <p className="text-muted-foreground py-2 text-center text-xs">
          No properties defined. Click below to add one.
        </p>
      ) : (
        properties.map((prop, i) => (
          <PropertyRow
            // eslint-disable-next-line react/no-array-index-key
            key={`${prop.name}-${i}`}
            depth={depth}
            property={prop}
            onChange={(updated) => {
              updateProperty(i, updated);
            }}
            onRemove={() => {
              removeProperty(i);
            }}
          />
        ))
      )}
      <Button
        className="h-8 w-full text-xs"
        size="sm"
        type="button"
        variant="outline"
        onClick={addProperty}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Add property
      </Button>
    </div>
  );
};
