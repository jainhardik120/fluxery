import { describe, expect, it } from 'vitest';

import { getTypeString } from '../ui/nodes/node-schema-utils';

describe('getTypeString', () => {
  it('returns "unknown" for undefined schema', () => {
    expect(getTypeString(undefined)).toBe('unknown');
  });

  it('returns the type for a simple string schema', () => {
    expect(getTypeString({ type: 'string' })).toBe('string');
  });

  it('returns the type for a number schema', () => {
    expect(getTypeString({ type: 'number' })).toBe('number');
  });

  it('returns the type for a boolean schema', () => {
    expect(getTypeString({ type: 'boolean' })).toBe('boolean');
  });

  it('returns the type for an object schema', () => {
    expect(getTypeString({ type: 'object' })).toBe('object');
  });

  it('returns "itemType[]" for array schemas with typed items', () => {
    expect(getTypeString({ type: 'array', items: { type: 'string' } })).toBe('string[]');
  });

  it('returns "number[]" for array of numbers', () => {
    expect(getTypeString({ type: 'array', items: { type: 'number' } })).toBe('number[]');
  });

  it('returns "any[]" for array schemas without item type', () => {
    expect(getTypeString({ type: 'array', items: {} })).toBe('any[]');
  });

  it('returns "enum" for schemas with enum', () => {
    expect(getTypeString({ enum: ['a', 'b', 'c'] })).toBe('enum');
  });

  it('returns "unknown" for empty schema object', () => {
    expect(getTypeString({})).toBe('unknown');
  });

  it('returns "integer" for integer type', () => {
    expect(getTypeString({ type: 'integer' })).toBe('integer');
  });
});
