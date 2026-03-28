import { toObjectSchema, type NodeSchemaLike } from '@fluxery/core';

import { JsonSchemaBuilder } from './json-schema-builder';

import type { FluxerySpecialFieldRendererProps, FluxerySpecialFields } from '../flow-context';

const InternalJsonSchemaBuilderField = ({ value, onChange }: FluxerySpecialFieldRendererProps) => {
  const schemaValue = toObjectSchema(value as NodeSchemaLike | undefined);
  return (
    <JsonSchemaBuilder
      maxHeight="360px"
      value={schemaValue}
      onValueChange={(nextSchema) => {
        onChange(nextSchema);
      }}
    />
  );
};

export const jsonEditorSpecialField = {
  jsonSchemaBuilder: {
    type: 'editor',
    component: InternalJsonSchemaBuilderField,
    display: 'dialog',
    dialogTitle: 'Schema Builder',
    dialogDescription: 'Define the JSON schema for this field.',
  },
} satisfies FluxerySpecialFields;
