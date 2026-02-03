'use client';

import { useEffect, useMemo, useState } from 'react';

import { Button } from '@workspace/ui/components/button';
import { Checkbox } from '@workspace/ui/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { Textarea } from '@workspace/ui/components/textarea';
import { Plus, Trash2, X } from 'lucide-react';

import { humanizeCamelCase } from '@/workflow/core/utils';
import { specialFields } from '@/workflow/nodes/special-fields';

import type { Node } from '../../types';
import type { z } from 'zod';

import { useFlow } from '../flow-context';

type FieldValue =
  | string
  | number
  | boolean
  | unknown[]
  | Record<string, unknown>
  | null
  | undefined;
type FormData = Record<string, FieldValue>;

const getStringValue = (val: unknown): string => {
  if (typeof val === 'string') {
    return val;
  }
  if (val !== null && val !== undefined && typeof val !== 'object' && typeof val !== 'function') {
    return String(val);
  }
  return '';
};

// eslint-disable-next-line sonarjs/function-return-type
const getDefaultValue = (type: string): FieldValue => {
  if (type === 'array') {
    return [];
  }
  if (type === 'boolean') {
    return false;
  }
  if (type === 'number' || type === 'integer') {
    return 0;
  }
  if (type === 'object') {
    return {};
  }
  return '';
};

const StringInput = ({
  value,
  onChange,
  placeholder,
}: {
  value: unknown;
  onChange: (value: string) => void;
  placeholder?: string;
}) => (
  <Input
    placeholder={placeholder ?? 'Enter value'}
    type="text"
    value={typeof value === 'string' ? value : ''}
    onChange={(e) => {
      onChange(e.target.value);
    }}
  />
);

const NumberInput = ({
  value,
  onChange,
  placeholder,
}: {
  value: unknown;
  onChange: (value: number) => void;
  placeholder?: string;
}) => (
  <Input
    placeholder={placeholder ?? 'Enter number'}
    type="number"
    value={typeof value === 'number' ? value : ''}
    onChange={(e) => {
      const parsed = parseFloat(e.target.value);
      onChange(Number.isNaN(parsed) ? 0 : parsed);
    }}
  />
);

const BooleanInput = ({
  value,
  onChange,
  label,
}: {
  value: unknown;
  onChange: (value: boolean) => void;
  label?: string;
}) => (
  <div className="flex items-center space-x-2">
    <Checkbox
      checked={(value as boolean) === true}
      onCheckedChange={(checked) => {
        onChange(checked === true);
      }}
    />
    <Label>{label ?? 'Boolean value'}</Label>
  </div>
);

const ObjectInput = ({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (value: Record<string, unknown>) => void;
}) => (
  <Textarea
    className="font-mono text-sm"
    placeholder={'{\n  "key": "value"\n}'}
    rows={4}
    value={JSON.stringify(value ?? {}, null, 2)}
    onChange={(e) => {
      try {
        const parsed = JSON.parse(e.target.value) as Record<string, unknown>;
        onChange(parsed);
      } catch {
        // Allow invalid JSON while typing
      }
    }}
  />
);

type SpecialFieldProps = {
  schema: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  specialField: string;
};
const isSpecialFieldKey = (key: string): key is keyof typeof specialFields => key in specialFields;

const SpecialField = (props: SpecialFieldProps) => {
  if (!isSpecialFieldKey(props.specialField)) {
    return null;
  }
  const specialFieldConfig = specialFields[props.specialField];
  const query = specialFieldConfig.options;
  if (typeof query !== 'function') {
    return <FixedSpecialField {...props} options={query} />;
  }
  if (typeof query === 'function') {
    return <QueriedSpecialField {...props} query={query} />;
  }

  return null;
};

const SelectField = ({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: Record<string, string>;
  value: unknown;
  onChange: (value: string) => void;
  placeholder?: string;
}) => {
  const stringValue = typeof value === 'string' ? value : '';

  return (
    <Select value={stringValue} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder ?? 'Select an option...'} />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([key, label]) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

const FixedSpecialField = (props: SpecialFieldProps & { options: Record<string, string> }) => {
  return (
    <SelectField
      options={props.options}
      value={props.value}
      onChange={(newValue) => {
        props.onChange(newValue);
      }}
    />
  );
};

const QueriedSpecialField = (
  props: SpecialFieldProps & {
    query: () => {
      data: Record<string, string> | undefined;
    };
  },
) => {
  const { data } = props.query();
  return (
    <SelectField
      options={data ?? {}}
      value={props.value}
      onChange={(newValue) => {
        props.onChange(newValue);
      }}
    />
  );
};

const InputField = ({
  schema,
  value,
  onChange,
  placeholder,
}: {
  schema: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  placeholder?: string;
}) => {
  const { type } = schema;
  if (
    'specialField' in schema &&
    schema['specialField'] !== undefined &&
    schema['specialField'] !== ''
  ) {
    return (
      <SpecialField
        schema={schema}
        specialField={schema['specialField'] as string}
        value={value}
        onChange={onChange}
      />
    );
  }
  if (type === 'string') {
    return <StringInput placeholder={placeholder} value={value} onChange={onChange} />;
  }

  if (type === 'number' || type === 'integer') {
    return <NumberInput placeholder={placeholder} value={value} onChange={onChange} />;
  }

  if (type === 'boolean') {
    return <BooleanInput label={placeholder} value={value} onChange={onChange} />;
  }

  if (type === 'object') {
    return <ObjectInput value={value} onChange={onChange} />;
  }

  return (
    <Input
      placeholder={placeholder ?? 'Enter value'}
      type="text"
      value={getStringValue(value)}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    />
  );
};

// Array Field Component
const ArrayField = ({
  propName,
  value,
  schema,
  description,
  onItemChange,
  onItemAdd,
  onItemDelete,
  onFieldRemove,
}: {
  propName: string;
  value: unknown[];
  schema: z.core.JSONSchema.JSONSchema;
  description?: string;
  onItemChange: (index: number, value: unknown) => void;
  onItemAdd: () => void;
  onItemDelete: (index: number) => void;
  onFieldRemove: () => void;
}) => {
  const readableTitle = useMemo(() => humanizeCamelCase(propName), [propName]);
  return (
    <div className="space-y-2 border p-3">
      <div className="flex items-center justify-between">
        <Label>{readableTitle}</Label>
        <div className="flex gap-2">
          <Button size="sm" type="button" variant="outline" onClick={onItemAdd}>
            <Plus className="mr-1 h-4 w-4" />
            Add Item
          </Button>
          <Button size="sm" type="button" variant="ghost" onClick={onFieldRemove}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {description === undefined ? null : (
        <p className="text-muted-foreground text-xs">{description}</p>
      )}
      <div className="space-y-2">
        {value.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No items. Click &quot;Add Item&quot; to add.
          </p>
        ) : (
          value.map((item, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <div key={`${propName}-${index}`} className="flex items-start gap-2">
              <div className="flex-1">
                <InputField
                  placeholder={`Item ${index + 1}`}
                  schema={schema}
                  value={item}
                  onChange={(newValue) => {
                    onItemChange(index, newValue);
                  }}
                />
              </div>
              <Button
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => {
                  onItemDelete(index);
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const RegularField = ({
  propName,
  value,
  onChange,
  onFieldRemove,
  schema,
}: {
  propName: string;
  value: unknown;
  onChange: (value: unknown) => void;
  onFieldRemove: () => void;
  schema: z.core.JSONSchema.JSONSchema;
}) => {
  const { type, description } = schema;
  const readableTitle = useMemo(() => humanizeCamelCase(propName), [propName]);
  if (type === undefined) {
    return null;
  }
  return (
    <div className="space-y-2 border p-3">
      <div className="flex items-center justify-between">
        <Label htmlFor={propName}>{readableTitle}</Label>
        <Button size="sm" type="button" variant="ghost" onClick={onFieldRemove}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <InputField
        placeholder={`Enter ${readableTitle}`}
        schema={schema}
        value={value}
        onChange={onChange}
      />
      {description === undefined ? null : (
        <p className="text-muted-foreground text-xs">{description}</p>
      )}
    </div>
  );
};

const FieldAddSelector = ({
  unconfiguredFields,
  selectedField,
  onFieldSelect,
  onFieldAdd,
}: {
  unconfiguredFields: [string, z.core.JSONSchema._JSONSchema][];
  selectedField: string;
  onFieldSelect: (field: string) => void;
  onFieldAdd: () => void;
}) => {
  if (unconfiguredFields.length === 0) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={selectedField} onValueChange={onFieldSelect}>
        <SelectTrigger className="flex-1">
          <SelectValue placeholder="Select a field to add..." />
        </SelectTrigger>
        <SelectContent>
          {unconfiguredFields.map(([propName]) => {
            return (
              <SelectItem key={propName} value={propName}>
                {propName}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
      <Button
        disabled={selectedField.length === 0}
        type="button"
        variant="outline"
        onClick={onFieldAdd}
      >
        <Plus className="mr-1 h-4 w-4" />
        Add Field
      </Button>
    </div>
  );
};

const JSONDialogContent = ({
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

export const JsonConfigurationDialog = ({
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
        <JSONDialogContent
          availableInputs={availableInputs}
          nodeData={nodeData}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
};
