'use client';

import { useEffect, useState } from 'react';

import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';

import {
  ArrayField,
  FieldAddSelector,
  getDefaultValue,
  RegularField,
  type FieldValue,
  type FormData,
} from './form-fields';

import type { Node } from '@workflow-editor/types';
import type { z } from 'zod';

import { useFlow } from '../../flow-context';

// ---------------------------------------------------------------------------
// Dialog content (form state management + field rendering)
// ---------------------------------------------------------------------------

const ConfigurationDialogContent = ({
  nodeData,
  availableInputs,
  onOpenChange,
}: {
  nodeData: Node;
  availableInputs: [string, z.core.JSONSchema._JSONSchema][];
  onOpenChange: (open: boolean) => void;
}) => {
  const {
    flow: { onNodesChange },
  } = useFlow();
  const [formData, setFormData] = useState<FormData>({});
  const [error, setError] = useState<string>('');
  const [selectedFieldToAdd, setSelectedFieldToAdd] = useState<string>('');

  useEffect(() => {
    const config = nodeData.data.configuration;
    if (config !== null && config !== undefined && typeof config === 'object') {
      setFormData(config as FormData);
    } else {
      setFormData({});
    }
  }, [nodeData, availableInputs]);

  const updateFormData = (fieldName: string, value: FieldValue) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }));
    setError('');
  };

  const removeField = (fieldName: string) => {
    setFormData((prev) => {
      const { [fieldName]: _, ...newData } = prev;
      return newData;
    });
  };

  const addField = () => {
    if (selectedFieldToAdd.length === 0) {
      return;
    }

    const fieldSchema = availableInputs.find(([name]) => name === selectedFieldToAdd);
    if (fieldSchema === undefined) {
      return;
    }

    const schema = fieldSchema[1] as Record<string, unknown>;
    const type = schema.type as string;
    const defaultValue = getDefaultValue(type);

    setFormData((prev) => ({ ...prev, [selectedFieldToAdd]: defaultValue }));
    setSelectedFieldToAdd('');
  };

  const updateArrayItem = (fieldName: string, index: number, value: unknown) => {
    setFormData((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const newArray = [...currentArray];
      newArray[index] = value;
      return { ...prev, [fieldName]: newArray };
    });
    setError('');
  };

  const addArrayItem = (fieldName: string, itemType: string) => {
    setFormData((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const defaultValue = getDefaultValue(itemType);
      return { ...prev, [fieldName]: [...currentArray, defaultValue] };
    });
  };

  const deleteArrayItem = (fieldName: string, index: number) => {
    setFormData((prev) => {
      const currentArray = Array.isArray(prev[fieldName]) ? prev[fieldName] : [];
      const newArray = currentArray.filter((_, i) => i !== index);
      return { ...prev, [fieldName]: newArray };
    });
  };

  const saveConfiguration = () => {
    try {
      setError('');
      const updatedNode = {
        ...nodeData,
        data: {
          ...nodeData.data,
          configuration: formData,
        },
      };
      onNodesChange([{ type: 'replace', id: nodeData.id, item: updatedNode }]);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error saving configuration');
    }
  };

  const renderField = (propName: string, propSchema: z.core.JSONSchema.JSONSchema) => {
    const schema = propSchema as Record<string, unknown>;
    const type = schema.type as string;
    const value = formData[propName];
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
        value={value}
        onChange={(newValue) => {
          updateFormData(propName, newValue as FieldValue);
        }}
        onFieldRemove={() => {
          removeField(propName);
        }}
      />
    );
  };

  const configuredFields = availableInputs.filter(([propName]) => propName in formData);
  const unconfiguredFields = availableInputs.filter(([propName]) => !(propName in formData));

  return (
    <>
      <DialogHeader>
        <DialogTitle>Configure Node</DialogTitle>
        <DialogDescription>
          Add fields to configure, or remove fields to allow connection from other nodes.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <FieldAddSelector
          selectedField={selectedFieldToAdd}
          unconfiguredFields={unconfiguredFields}
          onFieldAdd={addField}
          onFieldSelect={setSelectedFieldToAdd}
        />
        {configuredFields.length === 0 ? (
          <div className="border border-dashed p-4 text-center">
            <p className="text-muted-foreground text-sm">
              No fields configured. Add fields above to configure them, or leave them empty to
              connect from other nodes.
            </p>
          </div>
        ) : (
          configuredFields.map(([propName, propSchema]) => {
            if (typeof propSchema === 'object') {
              return renderField(propName, propSchema);
            }
            return null;
          })
        )}
        {error.length > 0 ? <p className="text-destructive text-sm">{error}</p> : null}
      </div>
      <DialogFooter>
        <Button
          variant="outline"
          onClick={() => {
            onOpenChange(false);
            setError('');
          }}
        >
          Cancel
        </Button>
        <Button onClick={saveConfiguration}>Save Configuration</Button>
      </DialogFooter>
    </>
  );
};

// ---------------------------------------------------------------------------
// Dialog wrapper
// ---------------------------------------------------------------------------

export const ConfigurationDialog = ({
  nodeData,
  open,
  onOpenChange,
  availableInputs,
}: {
  nodeData: Node;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableInputs: [string, z.core.JSONSchema._JSONSchema][];
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto">
        <ConfigurationDialogContent
          availableInputs={availableInputs}
          nodeData={nodeData}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
};
