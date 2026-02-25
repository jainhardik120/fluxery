'use client';

import { useMemo } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { Input } from '@hardik-jain/ui/components/input';
import { Label } from '@hardik-jain/ui/components/label';
import {
  getNodeConfiguration,
  toObjectSchema,
  TriggerHandle,
  type Edge,
  type Node,
  type NodeConfigurationField,
  type NodeSchemaLike,
} from '@hardik-jain/workflow-editor-core';
import { createDisplayName } from '@hardik-jain/workflow-editor-core/utils';
import { X } from 'lucide-react';

import {
  ArrayField,
  getDefaultValue,
  RegularField,
  SpecialFieldInput,
  type FieldValue,
} from './form-fields';

import type { z } from 'zod';

import {
  useFlow,
  type WorkflowEditorSpecialFieldRendererProps,
  type WorkflowEditorSpecialFields,
} from '../../flow-context';
import { JsonSchemaBuilder } from '../../json-schema-builder';

const INTERNAL_JSON_SCHEMA_SPECIAL_FIELD = '__workflow_editor_internal_json_schema_builder__';

const InternalJsonSchemaBuilderField = ({
  value,
  onChange,
}: WorkflowEditorSpecialFieldRendererProps) => {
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

const createHandlerFieldDefaultValue = (field: NodeConfigurationField): unknown => {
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

export const ConfigurationSection = ({
  nodeData,
  allInputs,
  nodeEdges,
  configurationFields,
  onDeleteEdge,
  onNodesChange,
  specialFields,
}: {
  nodeData: Node;
  allInputs: [string, z.core.JSONSchema._JSONSchema][];
  nodeEdges: Edge[];
  configurationFields: NodeConfigurationField[];
  onDeleteEdge: (edgeId: string) => void;
  onNodesChange: (changes: { type: 'replace'; id: string; item: Node }[]) => void;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const { theme } = useFlow();
  const mergedSpecialFields = useMemo<WorkflowEditorSpecialFields>(() => {
    return {
      ...(specialFields ?? {}),
      [INTERNAL_JSON_SCHEMA_SPECIAL_FIELD]: {
        type: 'editor',
        component: InternalJsonSchemaBuilderField,
        display: 'dialog',
        dialogTitle: 'Schema Builder',
        dialogDescription: 'Define the JSON schema for this field.',
      },
    };
  }, [specialFields]);
  const nodeConfiguration = useMemo<Record<string, FieldValue>>(
    () => getNodeConfiguration(nodeData) as Record<string, FieldValue>,
    [nodeData],
  );
  const incomingEdgesByInput = useMemo(() => {
    const edgesByInput = new Map<string, Edge[]>();
    for (const edge of nodeEdges) {
      if (
        edge.target !== nodeData.id ||
        edge.targetHandle === undefined ||
        edge.targetHandle === null ||
        edge.targetHandle === '' ||
        edge.targetHandle === TriggerHandle
      ) {
        continue;
      }
      const existing = edgesByInput.get(edge.targetHandle) ?? [];
      existing.push(edge);
      edgesByInput.set(edge.targetHandle, existing);
    }
    return edgesByInput;
  }, [nodeData.id, nodeEdges]);

  const updateConfiguration = (
    updater: (config: Record<string, FieldValue>) => Record<string, FieldValue>,
  ) => {
    const updatedNode: Node = {
      ...nodeData,
      data: {
        ...nodeData.data,
        configuration: updater(nodeConfiguration),
      },
    };
    onNodesChange([{ type: 'replace', id: nodeData.id, item: updatedNode }]);
  };

  const updateFieldValue = (fieldName: string, value: FieldValue) => {
    updateConfiguration((prev) => ({ ...prev, [fieldName]: value }));
  };

  const removeField = (fieldName: string) => {
    updateConfiguration((prev) => {
      const { [fieldName]: _, ...newData } = prev;
      return newData;
    });
  };

  const addField = (fieldName: string, fieldSchema: z.core.JSONSchema._JSONSchema) => {
    if (typeof fieldSchema !== 'object' || Array.isArray(fieldSchema)) {
      return;
    }

    const schema = fieldSchema as Record<string, unknown>;
    const type = schema.type as string;
    const defaultValue = getDefaultValue(type);

    updateConfiguration((prev) => ({ ...prev, [fieldName]: defaultValue }));
  };

  const updateArrayItem = (fieldName: string, index: number, value: unknown) => {
    updateConfiguration((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const newArray = [...currentArray];
      newArray[index] = value as FieldValue;
      return { ...prev, [fieldName]: newArray };
    });
  };

  const addArrayItem = (fieldName: string, itemType: string) => {
    updateConfiguration((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const defaultValue = getDefaultValue(itemType);
      return { ...prev, [fieldName]: [...currentArray, defaultValue] };
    });
  };

  const deleteArrayItem = (fieldName: string, index: number) => {
    updateConfiguration((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const newArray = currentArray.filter((_, i) => i !== index);
      return { ...prev, [fieldName]: newArray };
    });
  };
  const removeConnectedInput = (propName: string, edges: Edge[]) => {
    if (propName in nodeConfiguration) {
      removeField(propName);
    }
    edges.forEach((edge) => {
      onDeleteEdge(edge.id);
    });
  };

  const renderField = (propName: string, propSchema: z.core.JSONSchema.JSONSchema) => {
    const schema = propSchema as Record<string, unknown>;
    const type = schema.type as string;
    const value = nodeConfiguration[propName];
    const description =
      typeof schema.description === 'string' ? String(schema.description) : undefined;

    if (type === 'array') {
      const arrayValue = Array.isArray(value) ? value : [];
      const itemsSchema = propSchema.items;
      if (
        itemsSchema === undefined ||
        Array.isArray(itemsSchema) ||
        typeof itemsSchema !== 'object'
      ) {
        return null;
      }
      const itemType = itemsSchema.type;
      if (itemType === undefined) {
        return null;
      }
      return (
        <ArrayField
          key={propName}
          description={description}
          propName={propName}
          schema={itemsSchema}
          specialFields={mergedSpecialFields}
          value={arrayValue}
          onFieldRemove={() => {
            removeField(propName);
          }}
          onItemAdd={() => {
            addArrayItem(propName, itemType);
          }}
          onItemChange={(index, newValue) => {
            updateArrayItem(propName, index, newValue);
          }}
          onItemDelete={(index) => {
            deleteArrayItem(propName, index);
          }}
        />
      );
    }

    return (
      <RegularField
        key={propName}
        propName={propName}
        schema={schema}
        specialFields={mergedSpecialFields}
        value={value}
        onChange={(newValue) => {
          updateFieldValue(propName, newValue as FieldValue);
        }}
        onFieldRemove={() => {
          removeField(propName);
        }}
      />
    );
  };

  const renderHandlerField = (field: NodeConfigurationField) => {
    const value = nodeConfiguration[field.key] ?? createHandlerFieldDefaultValue(field);
    const specialFieldKey =
      field.specialField ??
      (field.editor === 'jsonSchemaBuilder' ? INTERNAL_JSON_SCHEMA_SPECIAL_FIELD : undefined);
    if (specialFieldKey !== undefined && specialFieldKey !== '') {
      const specialFieldConfig = mergedSpecialFields[specialFieldKey];
      return (
        <div key={`handler-${field.key}`} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          {specialFieldConfig === undefined ? (
            <p className="text-muted-foreground text-xs">
              Special field `{specialFieldKey}` is not configured.
            </p>
          ) : (
            <SpecialFieldInput
              context={{
                field,
                configuration: nodeConfiguration,
                node: nodeData,
                theme,
              }}
              label={field.label}
              specialField={specialFieldKey}
              specialFields={mergedSpecialFields}
              value={value}
              onChange={(nextValue) => {
                updateFieldValue(field.key, nextValue as FieldValue);
              }}
            />
          )}
        </div>
      );
    }

    return (
      <div key={`handler-${field.key}`} className="space-y-2 border p-3">
        <Label className="text-xs font-semibold">{field.label}</Label>
        {field.description === undefined ? null : (
          <p className="text-muted-foreground text-xs">{field.description}</p>
        )}
        <Input
          placeholder={field.placeholder ?? `Enter ${field.label}`}
          type="text"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => {
            updateFieldValue(field.key, event.target.value);
          }}
        />
      </div>
    );
  };

  const renderConnectedInput = (propName: string, connectedEdges: Edge[]) => {
    const readableTitle = createDisplayName(propName);
    const connectedSources = Array.from(
      new Set(
        connectedEdges.map((edge) => {
          if (
            edge.sourceHandle === undefined ||
            edge.sourceHandle === null ||
            edge.sourceHandle === ''
          ) {
            return edge.source;
          }
          return `${edge.source}.${edge.sourceHandle}`;
        }),
      ),
    );

    return (
      <div key={propName} className="space-y-2 border p-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{readableTitle}</span>
            <span className="text-muted-foreground text-xs">
              Connected from: {connectedSources.join(', ')}
            </span>
          </div>
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => {
              removeConnectedInput(propName, connectedEdges);
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  };

  const renderUnconfiguredInput = (propName: string, propSchema: z.core.JSONSchema.JSONSchema) => {
    const readableTitle = createDisplayName(propName);
    const description =
      typeof propSchema.description === 'string' ? String(propSchema.description) : undefined;
    return (
      <Button
        key={propName}
        className="h-auto w-full justify-start border-dashed px-3 py-3 text-left"
        size="sm"
        type="button"
        variant="outline"
        onClick={() => {
          addField(propName, propSchema);
        }}
      >
        <div className="flex flex-col items-start">
          <span className="text-sm font-medium">{readableTitle}</span>
          <span className="text-muted-foreground text-xs">Unconfigured. Click to configure.</span>
          {description === undefined ? null : (
            <span className="text-muted-foreground text-xs">{description}</span>
          )}
        </div>
      </Button>
    );
  };

  const renderedHandlerFields = configurationFields.map(renderHandlerField);
  const renderedInputs = allInputs.map(([propName, propSchema]) => {
    if (typeof propSchema !== 'object' || Array.isArray(propSchema)) {
      return null;
    }
    const connectedEdges = incomingEdgesByInput.get(propName) ?? [];
    if (connectedEdges.length > 0) {
      return renderConnectedInput(propName, connectedEdges);
    }
    if (propName in nodeConfiguration) {
      return renderField(propName, propSchema);
    }
    return renderUnconfiguredInput(propName, propSchema);
  });

  const renderedItems = [...renderedHandlerFields, ...renderedInputs];
  const hasRenderableItems = renderedItems.some((item) => item !== null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Configuration</h3>
      </div>
      {!hasRenderableItems ? (
        <div className="border border-dashed p-4 text-center">
          <p className="text-muted-foreground text-sm">No configuration available for this node.</p>
        </div>
      ) : (
        <div className="space-y-2">{renderedItems}</div>
      )}
    </div>
  );
};
