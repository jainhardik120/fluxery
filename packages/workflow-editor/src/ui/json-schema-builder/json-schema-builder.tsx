'use client';

import { useCallback, useMemo } from 'react';

import { Badge } from '@workspace/ui/components/badge';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { cn } from '@workspace/ui/lib/utils';

import { PropertyListEditor } from './property-editor';
import { definitionToJsonSchema, jsonSchemaToDefinition, type PropertyDescriptor } from './types';

import type { JSONSchema } from 'zod/v4/core';

// ---------------------------------------------------------------------------
// JsonSchemaBuilder — root component
// ---------------------------------------------------------------------------

/**
 * A visual JSON Schema builder for constructing object-type JSON Schemas.
 *
 * The root is always an object. Users can add properties of any type, including
 * nested objects, arrays, unions, enums, and literals, with optional/nullable
 * modifiers.
 *
 * The produced JSON Schema is fully compatible with:
 * - `isJsonSchemaSubset()` from `@workflow-editor/core/validation/schema-validator`
 * - `jsonSchemaToTypeString()` from `@workflow-editor/ui/json-schema-to-type-string`
 *
 * @example
 * ```tsx
 * const [schema, setSchema] = useState<JSONSchema.JSONSchema>({
 *   type: 'object',
 *   properties: {},
 *   additionalProperties: false,
 * });
 *
 * <JsonSchemaBuilder value={schema} onValueChange={setSchema} />
 * ```
 */
export const JsonSchemaBuilder = ({
  value,
  onValueChange,
  className,
  maxHeight,
}: {
  /** The current JSON Schema value (must be an object schema or undefined). */
  value?: JSONSchema._JSONSchema;
  /** Called whenever the schema changes. */
  onValueChange: (schema: JSONSchema.JSONSchema) => void;
  /** Additional CSS class names for the root container. */
  className?: string;
  /** Max height for the scroll area. Defaults to 'none'. */
  maxHeight?: string;
}) => {
  // Convert the incoming JSON Schema to our internal model
  const definition = useMemo(() => {
    if (value === undefined) {
      return { type: 'object' as const, properties: [] as PropertyDescriptor[] };
    }
    const def = jsonSchemaToDefinition(value);
    if (def.type !== 'object') {
      return { type: 'object' as const, properties: [] as PropertyDescriptor[] };
    }
    return def;
  }, [value]);

  const handlePropertiesChange = useCallback(
    (properties: PropertyDescriptor[]) => {
      const schema = definitionToJsonSchema({ type: 'object', properties });
      onValueChange(schema);
    },
    [onValueChange],
  );

  const propertyCount = definition.properties.length;

  const content = (
    <div className={cn('space-y-3', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Schema Properties</span>
          <Badge className="text-[10px]" variant="secondary">
            {propertyCount} {propertyCount === 1 ? 'field' : 'fields'}
          </Badge>
        </div>
        <Badge className="font-mono text-[10px]" variant="outline">
          object
        </Badge>
      </div>

      {/* Properties editor */}
      <PropertyListEditor
        depth={0}
        properties={definition.properties}
        onChange={handlePropertiesChange}
      />
    </div>
  );

  if (maxHeight !== undefined) {
    return (
      <ScrollArea className={cn('w-full', className)} style={{ maxHeight }}>
        <div className="p-1">{content}</div>
      </ScrollArea>
    );
  }

  return content;
};
