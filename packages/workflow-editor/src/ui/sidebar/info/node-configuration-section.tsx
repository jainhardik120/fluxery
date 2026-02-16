import { useCallback, useMemo, useState } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { Label } from '@hardik-jain/ui/components/label';
import { Settings } from 'lucide-react';

import { ConfigurationDialog } from './configuration-dialog';
import { InputField } from './form-fields';

import type { Node } from '../../../types';
import type { z } from 'zod';

import {
  toObjectSchema,
  type NodeConfigurationField,
  type NodeSchemaLike,
} from '../../../core/node-runtime';
import { useFlow } from '../../flow-context';
import { JsonSchemaBuilder } from '../../json-schema-builder';
import { WorkflowCodeEditor } from '../../workflow-code-editor';
import { useNodeSchema } from '../use-node-schema';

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
  if (field.type === 'number' || field.type === 'integer') {
    return 0;
  }
  if (field.type === 'boolean') {
    return false;
  }
  if (field.type === 'array') {
    return [];
  }
  if (field.type === 'object') {
    return {};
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

const HandlerConfigurationSection = ({
  nodeData,
  fields,
}: {
  nodeData: Node;
  fields: NodeConfigurationField[];
}) => {
  const {
    flow: { onNodesChange },
  } = useFlow();
  const existingConfiguration = useMemo(() => {
    if (!isConfigurationObject(nodeData.data.configuration)) {
      return {};
    }
    return nodeData.data.configuration;
  }, [nodeData.data.configuration]);

  const [formData, setFormData] = useState<Record<string, unknown>>(() => {
    return normalizeConfigurationForFields(existingConfiguration, fields);
  });

  const updateField = useCallback((fieldKey: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [fieldKey]: value }));
  }, []);

  const saveConfiguration = useCallback(() => {
    const updatedNode: Node = {
      ...nodeData,
      data: {
        ...nodeData.data,
        configuration: {
          ...existingConfiguration,
          ...formData,
        },
      },
    };

    onNodesChange([{ type: 'replace', id: nodeData.id, item: updatedNode }]);
  }, [existingConfiguration, formData, nodeData, onNodesChange]);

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
            maxHeight="220px"
            value={schemaValue}
            onValueChange={(nextSchema) => {
              updateField(field.key, nextSchema);
            }}
          />
        </div>
      );
    }

    if (field.editor === 'codeEditor') {
      const inputSchema = toObjectSchema(
        field.codeEditorInputSchemaField === undefined
          ? undefined
          : (formData[field.codeEditorInputSchemaField] as NodeSchemaLike | undefined),
      );
      const outputSchema = toObjectSchema(
        field.codeEditorOutputSchemaField === undefined
          ? undefined
          : (formData[field.codeEditorOutputSchemaField] as NodeSchemaLike | undefined),
      );

      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          <WorkflowCodeEditor
            height={280}
            inputSchema={inputSchema}
            outputSchema={outputSchema}
            value={typeof value === 'string' ? value : ''}
            onChange={(nextCode) => {
              updateField(field.key, nextCode);
            }}
          />
        </div>
      );
    }

    const schema = {
      type: field.type,
      ...(field.description === undefined ? {} : { description: field.description }),
    } as z.core.JSONSchema.JSONSchema;

    return (
      <div key={field.key} className="space-y-2 border p-3">
        <Label className="text-xs font-semibold">{field.label}</Label>
        <InputField
          placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}`}
          schema={schema}
          value={value}
          onChange={(nextValue) => {
            updateField(field.key, nextValue);
          }}
        />
      </div>
    );
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Node Settings</h3>
      </div>
      <div className="space-y-3 border p-3">
        {fields.map(renderField)}
        <Button className="w-full" size="sm" variant="outline" onClick={saveConfiguration}>
          Save Node Settings
        </Button>
      </div>
    </div>
  );
};

export const NodeConfigurationSection = ({ nodeData }: { nodeData: Node }) => {
  const {
    inputsViaConfiguration: configuredInputs,
    inputsAvailableForConfiguration: availableInputs,
    inputsNotViaEdges: availableConfigurationInputs,
    resolvedNodeSchema,
  } = useNodeSchema(nodeData);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const configurationFields = useMemo(() => {
    return resolvedNodeSchema?.configurationFields ?? [];
  }, [resolvedNodeSchema?.configurationFields]);
  const handlerConfigurationKey = useMemo(() => {
    return `${nodeData.id}:${JSON.stringify(nodeData.data.configuration ?? {})}:${configurationFields
      .map((field) => field.key)
      .join('|')}`;
  }, [configurationFields, nodeData.data.configuration, nodeData.id]);

  return (
    <div className="space-y-3">
      {configurationFields.length > 0 ? (
        <HandlerConfigurationSection
          key={handlerConfigurationKey}
          fields={configurationFields}
          nodeData={nodeData}
        />
      ) : null}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Configuration</h3>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setIsDialogOpen(true);
            }}
          >
            <Settings className="mr-1 h-3 w-3" />
            Set Config
          </Button>
        </div>

        <div className="space-y-3 border p-3">
          {configuredInputs.length > 0 ? (
            <div>
              <p className="text-muted-foreground mb-2 text-xs font-semibold">
                Configured Properties:
              </p>
              <div className="space-y-1">
                {configuredInputs.map(([propName, value]) => (
                  <div key={propName} className="bg-muted/50 rounded p-2 text-xs">
                    <span className="font-mono font-semibold">{propName}:</span>{' '}
                    <span className="text-muted-foreground font-mono">{JSON.stringify(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {availableInputs.length > 0 ? (
            <div>
              <p className="text-muted-foreground mb-2 text-xs font-semibold">
                Available to Configure:
              </p>
              <ul className="space-y-1 text-xs">
                {availableInputs.map(([propName]) => (
                  <li key={propName} className="flex items-center gap-2">
                    <span className="font-mono font-medium">{propName}</span>
                    <span className="text-muted-foreground">(needs configuration)</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {availableInputs.length === 0 && configuredInputs.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              All inputs are either connected or configured
            </p>
          ) : null}
        </div>

        <ConfigurationDialog
          availableInputs={availableConfigurationInputs}
          nodeData={nodeData}
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
        />
      </div>
    </div>
  );
};
