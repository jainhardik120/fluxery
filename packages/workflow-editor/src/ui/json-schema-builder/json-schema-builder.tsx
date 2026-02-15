'use client';

import { useCallback, useMemo } from 'react';

import { ScrollArea } from '@hardik-jain/ui/components/scroll-area';
import { cn } from '@hardik-jain/ui/lib/utils';

import { PropertyListEditor } from './property-editor';

import type { JSONSchema } from 'zod/v4/core';

import {
  definitionToJsonSchema,
  jsonSchemaToDefinition,
  type PropertyDescriptor,
} from '../../core/schema/schema-defination-to-json-schema';

export const JsonSchemaBuilder = ({
  value,
  onValueChange,
  className,
  maxHeight,
}: {
  value?: JSONSchema._JSONSchema;
  onValueChange: (schema: JSONSchema.JSONSchema) => void;
  className?: string;
  maxHeight?: string;
}) => {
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

  const content = (
    <PropertyListEditor
      depth={0}
      properties={definition.properties}
      onChange={handlePropertiesChange}
    />
  );

  if (maxHeight !== undefined) {
    return (
      <ScrollArea className={cn('w-full', className)} style={{ maxHeight }}>
        <div className="w-full p-1">{content}</div>
      </ScrollArea>
    );
  }

  return <div className={cn('w-full', className)}>{content}</div>;
};
