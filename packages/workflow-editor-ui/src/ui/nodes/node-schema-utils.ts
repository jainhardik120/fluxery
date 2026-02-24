import type { z } from 'zod';

type JSONSchema = z.core.JSONSchema.JSONSchema;

export const getTypeString = (schema: JSONSchema | undefined): string => {
  if (schema === undefined) {
    return 'unknown';
  }

  const schemaObj = schema as Record<string, unknown>;
  const type = schemaObj.type as string | undefined;

  if (type === 'array' && schemaObj.items !== undefined) {
    const items = schemaObj.items as Record<string, unknown>;
    const itemType = items.type as string | undefined;
    return `${itemType ?? 'any'}[]`;
  }

  if (schemaObj.enum !== undefined) {
    return `enum`;
  }

  return type ?? 'unknown';
};
