import { useCallback, useMemo, useState } from 'react';

import { Input } from '@hardik-jain/ui/components/input';
import { Label } from '@hardik-jain/ui/components/label';
import {
  toObjectSchema,
  type Node,
  type NodeConfigurationField,
  type NodeSchemaLike,
} from '@hardik-jain/workflow-editor-core';
import { type z } from 'zod';

import { SpecialFieldInput } from './form-fields';

import { useFlow } from '../../flow-context';
import { JsonSchemaBuilder } from '../../json-schema-builder';

const isConfigurationObject = (value: unknown): value is Record<string, unknown> => {
  return value !== null && value !== undefined && typeof value === 'object';
};

const createDefaultValue = (field: NodeConfigurationField): unknown => {
  if (field.defaultValue !== undefined) {
    return field.defaultValue;
  }
  if (field.editor === 'jsonSchemaBuilder') {
    return {
      type: 'object',
      properties: {},
      additionalProperties: false,
    } satisfies z.core.JSONSchema.JSONSchema;
  }
  return '';
};

const normalizeConfigurationForFields = (
  configuration: Record<string, unknown>,
  fields: NodeConfigurationField[],
) => {
  const data = { ...configuration };
  for (const field of fields) {
    if (data[field.key] !== undefined) {
      continue;
    }
    data[field.key] = createDefaultValue(field);
  }
  return data;
};

export const HandlerConfigurationSection = ({
  nodeData,
  fields,
  onNodesChange,
}: {
  nodeData: Node;
  fields: NodeConfigurationField[];
  onNodesChange: (changes: { type: 'replace'; id: string; item: Node }[]) => void;
}) => {
  const { theme, specialFields } = useFlow();
  const existingConfiguration = useMemo(() => {
    if (!isConfigurationObject(nodeData.data.configuration)) {
      return {};
    }
    return nodeData.data.configuration;
  }, [nodeData.data.configuration]);

  const [formData, setFormData] = useState<Record<string, unknown>>(() => {
    return normalizeConfigurationForFields(existingConfiguration, fields);
  });

  const updateField = useCallback(
    (fieldKey: string, value: unknown) => {
      setFormData((previous) => {
        const nextValues = { ...previous, [fieldKey]: value };
        const updatedNode: Node = {
          ...nodeData,
          data: {
            ...nodeData.data,
            configuration: {
              ...existingConfiguration,
              ...nextValues,
            },
          },
        };
        onNodesChange([{ type: 'replace', id: nodeData.id, item: updatedNode }]);
        return nextValues;
      });
    },
    [existingConfiguration, nodeData, onNodesChange],
  );

  const renderField = (field: NodeConfigurationField) => {
    const value = formData[field.key];
    if (field.editor === 'jsonSchemaBuilder') {
      const schemaValue = toObjectSchema(value as NodeSchemaLike | undefined);
      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          <JsonSchemaBuilder
            maxHeight="360px"
            value={schemaValue}
            onValueChange={(nextSchema) => {
              updateField(field.key, nextSchema);
            }}
          />
        </div>
      );
    }

    if (field.specialField !== undefined && field.specialField !== '') {
      const specialFieldConfig = specialFields?.[field.specialField];
      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          {specialFieldConfig === undefined ? (
            <p className="text-muted-foreground text-xs">
              Special field `{field.specialField}` is not configured.
            </p>
          ) : (
            <SpecialFieldInput
              context={{
                field,
                configuration: formData,
                node: nodeData,
                theme,
              }}
              label={field.label}
              specialField={field.specialField}
              specialFields={specialFields}
              value={value}
              onChange={(nextValue) => {
                updateField(field.key, nextValue);
              }}
            />
          )}
        </div>
      );
    }

    return (
      <div key={field.key} className="space-y-2 border p-3">
        <Label className="text-xs font-semibold">{field.label}</Label>
        {field.description === undefined ? null : (
          <p className="text-muted-foreground text-xs">{field.description}</p>
        )}
        <Input
          placeholder={field.placeholder ?? `Enter ${field.label}`}
          type="text"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => {
            updateField(field.key, event.target.value);
          }}
        />
      </div>
    );
  };

  if (fields.length === 0) {
    return null;
  }

  return <div className="space-y-3">{fields.map(renderField)}</div>;
};
