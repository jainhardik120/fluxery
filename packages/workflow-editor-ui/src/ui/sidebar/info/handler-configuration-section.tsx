import { useCallback, useMemo, useState } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@hardik-jain/ui/components/dialog';
import { Label } from '@hardik-jain/ui/components/label';
import {
  toObjectSchema,
  type Node,
  type NodeConfigurationField,
  type NodeSchemaLike,
} from '@hardik-jain/workflow-editor-core';
import { Settings } from 'lucide-react';
import { type z } from 'zod';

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

export const HandlerConfigurationSection = ({
  nodeData,
  fields,
  onNodesChange,
}: {
  nodeData: Node;
  fields: NodeConfigurationField[];
  onNodesChange: (changes: { type: 'replace'; id: string; item: Node }[]) => void;
}) => {
  const { theme, fieldEditors } = useFlow();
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
    values,
    onChange,
  }: {
    field: NodeConfigurationField;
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
            maxHeight="360px"
            value={schemaValue}
            onValueChange={(nextSchema) => {
              onChange(field.key, nextSchema);
            }}
          />
        </div>
      );
    }

    if (field.editor === 'codeEditor') {
      const CodeEditor = fieldEditors?.codeEditor;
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
          {CodeEditor === undefined ? (
            <p className="text-muted-foreground text-xs">
              No code editor configured for this workflow editor instance.
            </p>
          ) : (
            <CodeEditor
              height={DIALOG_CODE_EDITOR_HEIGHT}
              inputSchema={inputSchema}
              outputSchema={outputSchema}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={typeof value === 'string' ? value : ''}
              onChange={(nextCode) => {
                onChange(field.key, nextCode);
              }}
            />
          )}
        </div>
      );
    }
    if (field.editor === 'cronBuilder') {
      const CronBuilder = fieldEditors?.cronBuilder;
      return (
        <div key={field.key} className="space-y-2 border p-3">
          <Label className="text-xs font-semibold">{field.label}</Label>
          {field.description === undefined ? null : (
            <p className="text-muted-foreground text-xs">{field.description}</p>
          )}
          {CronBuilder === undefined ? (
            <p className="text-muted-foreground text-xs">
              No cron builder configured for this workflow editor instance.
            </p>
          ) : (
            <CronBuilder
              defaultValue={typeof value === 'string' ? value : ''}
              onChange={(nextCron) => {
                onChange(field.key, nextCron);
              }}
            />
          )}
        </div>
      );
    }
    return null;
  };

  if (fields.length === 0) {
    return null;
  }

  return (
    <Dialog
      open={isAdvancedDialogOpen}
      onOpenChange={(open) => {
        if (!open) {
          closeAdvancedDialog();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          className="w-full"
          size="sm"
          variant="outline"
          onClick={() => {
            openAdvancedDialog();
          }}
        >
          <Settings className="mr-1 h-3 w-3" />
          Configure Advanced
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Advanced Node Settings</DialogTitle>
          <DialogDescription>Configure advanced fields for this node.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {fields.map((field) =>
            renderField({
              field,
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
  );
};
