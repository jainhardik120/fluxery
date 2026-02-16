import { useCallback, useMemo, useState } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@hardik-jain/ui/components/dialog';
import { Label } from '@hardik-jain/ui/components/label';
import { Settings } from 'lucide-react';

import { ConfigurationSection } from './configuration-dialog';
import { InputField } from './form-fields';

import type { Node, SpecialFields } from '../../../types';
import type { z } from 'zod';

import {
  toObjectSchema,
  type NodeConfigurationField,
  type NodeSchemaLike,
  type ResolvedNodeSchema,
} from '../../../core/runtime';
import { JsonSchemaBuilder } from '../../json-schema-builder';
import { WorkflowCodeEditor } from '../../workflow-code-editor';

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

const INLINE_CODE_EDITOR_HEIGHT = 280;
const DIALOG_CODE_EDITOR_HEIGHT = 380;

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

const isDialogOnlyHandlerField = (field: NodeConfigurationField) => {
  return field.editor === 'jsonSchemaBuilder' || field.editor === 'codeEditor';
};

const HandlerConfigurationSection = ({
  nodeData,
  fields,
  onNodesChange,
  specialFields,
}: {
  nodeData: Node;
  fields: NodeConfigurationField[];
  onNodesChange: (changes: { type: 'replace'; id: string; item: Node }[]) => void;
  specialFields?: SpecialFields;
}) => {
  const existingConfiguration = useMemo(() => {
    if (!isConfigurationObject(nodeData.data.configuration)) {
      return {};
    }
    return nodeData.data.configuration;
  }, [nodeData.data.configuration]);

  const [formData, setFormData] = useState<Record<string, unknown>>(() => {
    return normalizeConfigurationForFields(existingConfiguration, fields);
  });
  const [isAdvancedDialogOpen, setIsAdvancedDialogOpen] = useState(false);
  const [advancedDialogData, setAdvancedDialogData] = useState<Record<string, unknown> | null>(
    null,
  );
  const inlineFields = useMemo(
    () => fields.filter((field) => !isDialogOnlyHandlerField(field)),
    [fields],
  );
  const dialogOnlyFields = useMemo(
    () => fields.filter((field) => isDialogOnlyHandlerField(field)),
    [fields],
  );

  const updateField = useCallback((fieldKey: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [fieldKey]: value }));
  }, []);
  const updateAdvancedField = useCallback((fieldKey: string, value: unknown) => {
    setAdvancedDialogData((prev) => ({ ...(prev ?? {}), [fieldKey]: value }));
  }, []);

  const saveConfiguration = useCallback(
    (values: Record<string, unknown> = formData) => {
      const updatedNode: Node = {
        ...nodeData,
        data: {
          ...nodeData.data,
          configuration: {
            ...existingConfiguration,
            ...values,
          },
        },
      };

      onNodesChange([{ type: 'replace', id: nodeData.id, item: updatedNode }]);
    },
    [existingConfiguration, formData, nodeData, onNodesChange],
  );

  const openAdvancedDialog = useCallback(() => {
    setAdvancedDialogData(formData);
    setIsAdvancedDialogOpen(true);
  }, [formData]);

  const closeAdvancedDialog = useCallback(() => {
    setIsAdvancedDialogOpen(false);
    setAdvancedDialogData(null);
  }, []);

  const saveAdvancedDialog = useCallback(() => {
    if (advancedDialogData === null) {
      return;
    }
    setFormData(advancedDialogData);
    saveConfiguration(advancedDialogData);
    closeAdvancedDialog();
  }, [advancedDialogData, closeAdvancedDialog, saveConfiguration]);

  const renderField = ({
    field,
    isDialog,
    values,
    onChange,
  }: {
    field: NodeConfigurationField;
    isDialog: boolean;
    values: Record<string, unknown>;
    onChange: (fieldKey: string, value: unknown) => void;
  }) => {
    const value = values[field.key];
    if (field.editor === 'jsonSchemaBuilder') {
      const schemaValue = toObjectSchema(value as NodeSchemaLike | undefined);
      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          <JsonSchemaBuilder
            maxHeight={isDialog ? '360px' : '220px'}
            value={schemaValue}
            onValueChange={(nextSchema) => {
              onChange(field.key, nextSchema);
            }}
          />
        </div>
      );
    }

    if (field.editor === 'codeEditor') {
      const inputSchema = toObjectSchema(
        field.codeEditorInputSchemaField === undefined
          ? undefined
          : (values[field.codeEditorInputSchemaField] as NodeSchemaLike | undefined),
      );
      const outputSchema = toObjectSchema(
        field.codeEditorOutputSchemaField === undefined
          ? undefined
          : (values[field.codeEditorOutputSchemaField] as NodeSchemaLike | undefined),
      );

      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          <WorkflowCodeEditor
            height={isDialog ? DIALOG_CODE_EDITOR_HEIGHT : INLINE_CODE_EDITOR_HEIGHT}
            inputSchema={inputSchema}
            outputSchema={outputSchema}
            value={typeof value === 'string' ? value : ''}
            onChange={(nextCode) => {
              onChange(field.key, nextCode);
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
          specialFields={specialFields}
          value={value}
          onChange={(nextValue) => {
            onChange(field.key, nextValue);
          }}
        />
      </div>
    );
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Node Settings</h3>
        {dialogOnlyFields.length > 0 ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              openAdvancedDialog();
            }}
          >
            <Settings className="mr-1 h-3 w-3" />
            Configure Advanced
          </Button>
        ) : null}
      </div>
      <div className="space-y-3 border p-3">
        {inlineFields.length > 0
          ? inlineFields.map((field) =>
              renderField({
                field,
                isDialog: false,
                values: formData,
                onChange: updateField,
              }),
            )
          : null}
        {dialogOnlyFields.length > 0 && inlineFields.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            Advanced code and JSON schema settings are available in the dialog.
          </p>
        ) : null}
        <Button
          className="w-full"
          size="sm"
          variant="outline"
          onClick={() => {
            saveConfiguration();
          }}
        >
          Save Node Settings
        </Button>
      </div>
      {dialogOnlyFields.length > 0 ? (
        <Dialog
          open={isAdvancedDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              closeAdvancedDialog();
            }
          }}
        >
          <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle>Advanced Node Settings</DialogTitle>
              <DialogDescription>
                Configure code and JSON schema fields for this node.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {dialogOnlyFields.map((field) =>
                renderField({
                  field,
                  isDialog: true,
                  values: advancedDialogData ?? formData,
                  onChange: updateAdvancedField,
                }),
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  closeAdvancedDialog();
                }}
              >
                Cancel
              </Button>
              <Button onClick={saveAdvancedDialog}>Save Node Settings</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
};

export const NodeConfigurationSection = ({
  nodeData,
  availableConfigurationInputs,
  resolvedNodeSchema,
  onNodesChange,
  specialFields,
}: {
  nodeData: Node;
  availableConfigurationInputs: [string, z.core.JSONSchema._JSONSchema][];
  resolvedNodeSchema?: ResolvedNodeSchema;
  onNodesChange: (changes: { type: 'replace'; id: string; item: Node }[]) => void;
  specialFields?: SpecialFields;
}) => {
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
          specialFields={specialFields}
          onNodesChange={onNodesChange}
        />
      ) : null}
      <ConfigurationSection
        availableInputs={availableConfigurationInputs}
        nodeData={nodeData}
        specialFields={specialFields}
        onNodesChange={onNodesChange}
      />
    </div>
  );
};
