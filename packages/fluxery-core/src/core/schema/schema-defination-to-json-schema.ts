import type { JSONSchema } from 'zod/v4/core';

/**
 * The subset of JSON Schema types the builder can produce.
 * These map 1:1 to what `jsonSchemaToTypeString` and `isJsonSchemaSubset` understand.
 */
export type SchemaType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'object'
  | 'array'
  | 'enum'
  | 'literal'
  | 'union';

/** Display metadata for each type in the builder UI. */
export const SCHEMA_TYPE_OPTIONS: { value: SchemaType; label: string }[] = [
  { value: 'string', label: 'String' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'null', label: 'Null' },
  { value: 'object', label: 'Object' },
  { value: 'array', label: 'Array' },
  { value: 'enum', label: 'Enum' },
  { value: 'literal', label: 'Literal' },
  { value: 'union', label: 'Union' },
];

/** Describes a single property within an object schema. */
export interface PropertyDescriptor {
  /** Property key name */
  name: string;
  /** Whether the property is required */
  required: boolean;
  /** Whether the property is nullable (wraps in anyOf with null) */
  nullable: boolean;
  /** The property's schema definition */
  schema: SchemaDefinition;
}

/**
 * Internal model used by the builder to represent a schema being constructed.
 * This is NOT the final JSON Schema — it's the editable form model that gets
 * converted to/from JSON Schema via helper functions.
 */
export type SchemaDefinition =
  | { type: 'string' }
  | { type: 'number' }
  | { type: 'boolean' }
  | { type: 'null' }
  | { type: 'object'; properties: PropertyDescriptor[] }
  | { type: 'array'; items: SchemaDefinition }
  | { type: 'enum'; values: string[] }
  | { type: 'literal'; value: string | number | boolean }
  | { type: 'union'; variants: SchemaDefinition[] };

// ---------------------------------------------------------------------------
// Conversion: SchemaDefinition → JSON Schema
// ---------------------------------------------------------------------------

const wrapNullable = (schema: JSONSchema.JSONSchema, nullable: boolean): JSONSchema.JSONSchema => {
  if (!nullable) return schema;
  return { anyOf: [schema, { type: 'null' }] };
};

/** Convert a SchemaDefinition into a standards-compliant JSON Schema object. */
export const definitionToJsonSchema = (def: SchemaDefinition): JSONSchema.JSONSchema => {
  switch (def.type) {
    case 'string':
      return { type: 'string' };
    case 'number':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'null':
      return { type: 'null' };

    case 'object': {
      const properties: Record<string, JSONSchema.JSONSchema> = {};
      const required: string[] = [];

      for (const prop of def.properties) {
        const propSchema = definitionToJsonSchema(prop.schema);
        properties[prop.name] = wrapNullable(propSchema, prop.nullable);
        if (prop.required) {
          required.push(prop.name);
        }
      }

      return {
        type: 'object' as const,
        properties,
        ...(required.length > 0 ? { required } : {}),
        additionalProperties: false,
      };
    }

    case 'array':
      return {
        type: 'array' as const,
        items: definitionToJsonSchema(def.items),
      };

    case 'enum':
      return { enum: def.values };

    case 'literal':
      return { const: def.value };

    case 'union':
      return {
        anyOf: def.variants.map(definitionToJsonSchema),
      };
  }
};

// ---------------------------------------------------------------------------
// Conversion: JSON Schema → SchemaDefinition
// ---------------------------------------------------------------------------

/** Convert a JSON Schema object back into the builder's internal model. */
export const jsonSchemaToDefinition = (schema: JSONSchema._JSONSchema): SchemaDefinition => {
  if (typeof schema === 'boolean') {
    // true = accept anything → treat as string fallback; false = never
    return { type: 'string' };
  }

  const s = schema as JSONSchema.JSONSchema;

  // const → literal
  if (s.const !== undefined) {
    return { type: 'literal', value: s.const as string | number | boolean };
  }

  // enum
  if (s.enum !== undefined) {
    return { type: 'enum', values: s.enum.map((v) => String(v)) };
  }

  // anyOf / oneOf → could be nullable or union
  const unionVariants = s.anyOf ?? s.oneOf;
  if (unionVariants !== undefined) {
    const nonNull = unionVariants.filter(
      (v) => !(typeof v === 'object' && (v as JSONSchema.JSONSchema).type === 'null'),
    );
    const hasNull = nonNull.length < unionVariants.length;

    // If it's a nullable wrapper (exactly 2 variants, one is null), unwrap
    // This will be handled at the property level, but if we encounter it standalone:
    if (hasNull && nonNull.length === 1) {
      return jsonSchemaToDefinition(nonNull[0] as JSONSchema._JSONSchema);
    }

    // True union
    return {
      type: 'union',
      variants: nonNull.map((v) => jsonSchemaToDefinition(v as JSONSchema._JSONSchema)),
    };
  }

  switch (s.type) {
    case 'string':
      return { type: 'string' };
    case 'number':
    case 'integer':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'null':
      return { type: 'null' };

    case 'array': {
      const { items } = s;
      if (items !== undefined && !Array.isArray(items)) {
        return { type: 'array', items: jsonSchemaToDefinition(items as JSONSchema._JSONSchema) };
      }
      return { type: 'array', items: { type: 'string' } };
    }

    case 'object': {
      if (s.properties !== undefined) {
        const required = new Set(s.required ?? []);
        const properties: PropertyDescriptor[] = Object.entries(
          s.properties as Record<string, JSONSchema._JSONSchema>,
        ).map(([name, propSchema]) => {
          // Detect nullable wrapper
          let innerSchema = propSchema;
          let nullable = false;
          if (typeof propSchema === 'object') {
            const ps = propSchema as JSONSchema.JSONSchema;
            const pUnion = ps.anyOf ?? ps.oneOf;
            if (pUnion !== undefined) {
              const pNonNull = pUnion.filter(
                (v) => !(typeof v === 'object' && (v as JSONSchema.JSONSchema).type === 'null'),
              );
              if (pNonNull.length < pUnion.length && pNonNull.length === 1) {
                nullable = true;
                innerSchema = pNonNull[0] as JSONSchema._JSONSchema;
              }
            }
          }

          return {
            name,
            required: required.has(name),
            nullable,
            schema: jsonSchemaToDefinition(innerSchema),
          };
        });
        return { type: 'object', properties };
      }
      return { type: 'object', properties: [] };
    }
    case undefined:
    default:
      return { type: 'string' };
  }
};

// ---------------------------------------------------------------------------
// Default values
// ---------------------------------------------------------------------------

/** Create a default SchemaDefinition for a given type. */
export const createDefaultDefinition = (type: SchemaType): SchemaDefinition => {
  switch (type) {
    case 'string':
      return { type: 'string' };
    case 'number':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'null':
      return { type: 'null' };
    case 'object':
      return { type: 'object', properties: [] };
    case 'array':
      return { type: 'array', items: { type: 'string' } };
    case 'enum':
      return { type: 'enum', values: ['value1'] };
    case 'literal':
      return { type: 'literal', value: '' };
    case 'union':
      return { type: 'union', variants: [{ type: 'string' }, { type: 'number' }] };
  }
};

/** Create a default PropertyDescriptor with a given name. */
export const createDefaultProperty = (name: string): PropertyDescriptor => ({
  name,
  required: true,
  nullable: false,
  schema: { type: 'string' },
});
