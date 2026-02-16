import { z } from 'zod';

import type {
  NodeEventSchemaLike,
  NodeSchemaLike,
  ResolvedNodeEventSchema,
  ResolvedObjectSchema,
  SchemaParseResult,
} from './types';
import type { NodeEvent } from '../../types';

export const EMPTY_OBJECT_SCHEMA: ResolvedObjectSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const createEmptyObjectSchema = (): ResolvedObjectSchema => ({
  ...EMPTY_OBJECT_SCHEMA,
  properties: {},
});

const isZodSchema = (schema: unknown): schema is z.ZodTypeAny => {
  return (
    schema !== null &&
    schema !== undefined &&
    typeof schema === 'object' &&
    'safeParse' in schema &&
    typeof (schema as { safeParse?: unknown }).safeParse === 'function'
  );
};

const normalizeRequired = (required: unknown): string[] | undefined => {
  if (!Array.isArray(required)) {
    return undefined;
  }
  const entries = required.filter((item): item is string => typeof item === 'string');
  return entries.length > 0 ? entries : undefined;
};

const normalizeProperties = (
  properties: unknown,
): Record<string, z.core.JSONSchema._JSONSchema> => {
  if (properties === null || properties === undefined || typeof properties !== 'object') {
    return {};
  }
  return properties as Record<string, z.core.JSONSchema._JSONSchema>;
};

export const toObjectSchema = (schema: NodeSchemaLike | undefined): ResolvedObjectSchema => {
  if (schema === undefined || typeof schema === 'boolean') {
    return createEmptyObjectSchema();
  }

  const jsonSchema = isZodSchema(schema)
    ? (z.toJSONSchema(schema) as z.core.JSONSchema._JSONSchema)
    : (schema as z.core.JSONSchema._JSONSchema);

  if (typeof jsonSchema !== 'object' || Array.isArray(jsonSchema)) {
    return createEmptyObjectSchema();
  }

  const schemaObj = jsonSchema as Record<string, unknown>;
  const hasObjectShape = schemaObj.type === 'object' || schemaObj.properties !== undefined;
  if (!hasObjectShape) {
    return createEmptyObjectSchema();
  }

  const properties = normalizeProperties(schemaObj.properties);
  const required = normalizeRequired(schemaObj.required);

  return {
    ...(schemaObj as z.core.JSONSchema.JSONSchema),
    type: 'object',
    properties,
    ...(required !== undefined ? { required } : {}),
  };
};

export const toEventSchemaLike = (
  events: Record<string, NodeEvent> | undefined,
): Record<string, NodeEventSchemaLike> | undefined => {
  if (events === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(events).map(([eventName, eventDefinition]) => [
      eventName,
      {
        description: eventDefinition.description,
        data: eventDefinition.data,
      },
    ]),
  );
};

export const toResolvedEvents = (
  events: Record<string, NodeEventSchemaLike> | undefined,
): Record<string, ResolvedNodeEventSchema> | undefined => {
  if (events === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(events).map(([eventName, eventDefinition]) => [
      eventName,
      {
        description: eventDefinition.description,
        data: toObjectSchema(eventDefinition.data),
      },
    ]),
  );
};

export const safeParseSchema = (
  schema: NodeSchemaLike | undefined,
  value: unknown,
): SchemaParseResult => {
  if (schema === undefined || !isZodSchema(schema)) {
    return { success: true, data: value };
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.message,
    };
  }
  return {
    success: true,
    data: parsed.data,
  };
};

export const parseSchemaOrThrow = (
  schema: NodeSchemaLike | undefined,
  value: unknown,
  errorPrefix: string,
): unknown => {
  const parsed = safeParseSchema(schema, value);
  if (!parsed.success) {
    throw new Error(`${errorPrefix}: ${parsed.error}`);
  }
  return parsed.data;
};

/* eslint-disable sonarjs/function-return-type */
export const getSchemaProperty = (
  schema: ResolvedObjectSchema | undefined,
  propertyName: string,
): z.core.JSONSchema._JSONSchema | undefined => {
  return schema?.properties[propertyName];
};
/* eslint-enable sonarjs/function-return-type */
