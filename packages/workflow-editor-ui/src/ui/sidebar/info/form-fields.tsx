'use client';

import { useMemo, useState } from 'react';

import { createDisplayName } from '@fluxery/core/utils';
import { Button } from '@fluxery/design-system/components/button';
import { Checkbox } from '@fluxery/design-system/components/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@fluxery/design-system/components/dialog';
import { Input } from '@fluxery/design-system/components/input';
import { Label } from '@fluxery/design-system/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@fluxery/design-system/components/select';
import { Textarea } from '@fluxery/design-system/components/textarea';
import { Plus, Trash2, X } from 'lucide-react';

import type {
  WorkflowEditorSpecialFieldContext,
  WorkflowEditorSpecialFields,
} from '../../flow-context';
import type { z } from 'zod';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FieldValue =
  | string
  | number
  | boolean
  | unknown[]
  | Record<string, unknown>
  | null
  | undefined;

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

const getStringValue = (val: unknown): string => {
  if (typeof val === 'string') {
    return val;
  }
  if (val !== null && val !== undefined && typeof val !== 'object' && typeof val !== 'function') {
    return String(val);
  }
  return '';
};

export const getDefaultValue = (type: string): FieldValue => {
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

// ---------------------------------------------------------------------------
// Primitive input components
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Select / Special field components
// ---------------------------------------------------------------------------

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
          <SelectItem key={key} value={label}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

type SpecialFieldProps = {
  schema?: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  specialField: string;
  specialFields?: WorkflowEditorSpecialFields;
  context?: WorkflowEditorSpecialFieldContext;
  label?: string;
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

const SpecialEditorField = (
  props: SpecialFieldProps & {
    config: Extract<
      WorkflowEditorSpecialFields[string],
      {
        type: 'editor';
      }
    >;
  },
) => {
  const [open, setOpen] = useState(false);
  const EditorComponent = props.config.component;
  if (props.config.display !== 'dialog') {
    return (
      <EditorComponent context={props.context} value={props.value} onChange={props.onChange} />
    );
  }

  const title = props.config.dialogTitle ?? `Edit ${props.label ?? 'Value'}`;
  const description = props.config.dialogDescription ?? props.schema?.description;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full justify-start" size="sm" type="button" variant="outline">
          {`Edit ${props.label ?? 'Value'}`}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description === undefined ? null : <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <EditorComponent context={props.context} value={props.value} onChange={props.onChange} />
      </DialogContent>
    </Dialog>
  );
};

export const SpecialFieldInput = (props: SpecialFieldProps) => {
  if (props.specialFields === undefined) {
    return null;
  }
  const specialFieldConfig = props.specialFields[props.specialField];
  if (specialFieldConfig === undefined) {
    return null;
  }

  if (specialFieldConfig.type === 'options') {
    const query = specialFieldConfig.options;
    if (typeof query !== 'function') {
      return <FixedSpecialField {...props} options={query} />;
    }
    return <QueriedSpecialField {...props} query={query} />;
  }

  return <SpecialEditorField {...props} config={specialFieldConfig} />;
};

// ---------------------------------------------------------------------------
// Generic InputField (delegates to the right primitive)
// ---------------------------------------------------------------------------

const InputField = ({
  schema,
  value,
  onChange,
  placeholder,
  label,
  specialFields,
}: {
  schema: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  placeholder?: string;
  label?: string;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const { type } = schema;
  if (
    'specialField' in schema &&
    schema['specialField'] !== undefined &&
    schema['specialField'] !== ''
  ) {
    return (
      <SpecialFieldInput
        label={label}
        schema={schema}
        specialField={schema['specialField'] as string}
        specialFields={specialFields}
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

// ---------------------------------------------------------------------------
// Composite field components (used by the configuration dialog)
// ---------------------------------------------------------------------------

export const ArrayField = ({
  propName,
  value,
  schema,
  description,
  onItemChange,
  onItemAdd,
  onItemDelete,
  onFieldRemove,
  specialFields,
}: {
  propName: string;
  value: unknown[];
  schema: z.core.JSONSchema.JSONSchema;
  description?: string;
  onItemChange: (index: number, value: unknown) => void;
  onItemAdd: () => void;
  onItemDelete: (index: number) => void;
  onFieldRemove: () => void;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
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
                  label={`Item ${index + 1}`}
                  placeholder={`Item ${index + 1}`}
                  schema={schema}
                  specialFields={specialFields}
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

export const RegularField = ({
  propName,
  value,
  onChange,
  onFieldRemove,
  schema,
  specialFields,
}: {
  propName: string;
  value: unknown;
  onChange: (value: unknown) => void;
  onFieldRemove: () => void;
  schema: z.core.JSONSchema.JSONSchema;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const { type, description } = schema;
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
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
        label={readableTitle}
        placeholder={`Enter ${readableTitle}`}
        schema={schema}
        specialFields={specialFields}
        value={value}
        onChange={onChange}
      />
      {description === undefined ? null : (
        <p className="text-muted-foreground text-xs">{description}</p>
      )}
    </div>
  );
};

const SchemaFormArrayField = ({
  propName,
  value,
  schema,
  description,
  onItemChange,
  onItemAdd,
  onItemDelete,
  specialFields,
}: {
  propName: string;
  value: unknown[];
  schema: z.core.JSONSchema.JSONSchema;
  description?: string;
  onItemChange: (index: number, value: unknown) => void;
  onItemAdd: () => void;
  onItemDelete: (index: number) => void;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  return (
    <div className="space-y-2 border p-3">
      <div className="flex items-center justify-between">
        <Label>{readableTitle}</Label>
        <Button size="sm" type="button" variant="outline" onClick={onItemAdd}>
          <Plus className="mr-1 h-4 w-4" />
          Add Item
        </Button>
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
                  label={`Item ${index + 1}`}
                  placeholder={`Item ${index + 1}`}
                  schema={schema}
                  specialFields={specialFields}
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

const SchemaFormRegularField = ({
  propName,
  value,
  onChange,
  schema,
  specialFields,
}: {
  propName: string;
  value: unknown;
  onChange: (value: unknown) => void;
  schema: z.core.JSONSchema.JSONSchema;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  const { type, description } = schema;
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  if (type === undefined) {
    return null;
  }

  return (
    <div className="space-y-2 border p-3">
      <Label htmlFor={propName}>{readableTitle}</Label>
      <InputField
        label={readableTitle}
        placeholder={`Enter ${readableTitle}`}
        schema={schema}
        specialFields={specialFields}
        value={value}
        onChange={onChange}
      />
      {description === undefined ? null : (
        <p className="text-muted-foreground text-xs">{description}</p>
      )}
    </div>
  );
};

export const JsonSchemaObjectForm = ({
  schema,
  value,
  onChange,
  specialFields,
}: {
  schema: z.core.JSONSchema._JSONSchema | null | undefined;
  value: Record<string, FieldValue>;
  onChange: (value: Record<string, FieldValue>) => void;
  specialFields?: WorkflowEditorSpecialFields;
}) => {
  if (
    schema === null ||
    schema === undefined ||
    typeof schema !== 'object' ||
    Array.isArray(schema)
  ) {
    return (
      <p className="text-muted-foreground text-sm">
        This trigger does not define any payload fields.
      </p>
    );
  }

  if (schema.type !== 'object') {
    return (
      <p className="text-muted-foreground text-sm">
        Payload schemas must be objects to render form fields.
      </p>
    );
  }

  const properties = schema.properties ?? {};
  const entries = Object.entries(properties);
  if (entries.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        This trigger does not define any payload fields.
      </p>
    );
  }

  const updateFieldValue = (fieldName: string, nextValue: FieldValue) => {
    onChange({ ...value, [fieldName]: nextValue });
  };

  const updateArrayItem = (fieldName: string, index: number, nextValue: unknown) => {
    const currentArray = Array.isArray(value[fieldName]) ? (value[fieldName] as unknown[]) : [];
    const nextArray = [...currentArray];
    nextArray[index] = nextValue;
    onChange({ ...value, [fieldName]: nextArray as FieldValue });
  };

  const addArrayItem = (fieldName: string, itemType: string) => {
    const currentArray = Array.isArray(value[fieldName]) ? (value[fieldName] as unknown[]) : [];
    onChange({
      ...value,
      [fieldName]: [...currentArray, getDefaultValue(itemType)] as FieldValue,
    });
  };

  const deleteArrayItem = (fieldName: string, index: number) => {
    const currentArray = Array.isArray(value[fieldName]) ? (value[fieldName] as unknown[]) : [];
    onChange({
      ...value,
      [fieldName]: currentArray.filter((_, itemIndex) => itemIndex !== index) as FieldValue,
    });
  };

  return (
    <div className="space-y-3">
      {entries.map(([propName, propSchema]) => {
        if (typeof propSchema !== 'object' || Array.isArray(propSchema)) {
          return null;
        }

        if (propSchema.type === 'array') {
          const itemsSchema = propSchema.items;
          if (
            itemsSchema === undefined ||
            typeof itemsSchema !== 'object' ||
            Array.isArray(itemsSchema) ||
            itemsSchema.type === undefined
          ) {
            return null;
          }

          const itemType = itemsSchema.type;

          return (
            <SchemaFormArrayField
              key={propName}
              description={propSchema.description}
              propName={propName}
              schema={itemsSchema}
              specialFields={specialFields}
              value={Array.isArray(value[propName]) ? (value[propName] as unknown[]) : []}
              onItemAdd={() => {
                addArrayItem(propName, itemType);
              }}
              onItemChange={(index, nextValue) => {
                updateArrayItem(propName, index, nextValue);
              }}
              onItemDelete={(index) => {
                deleteArrayItem(propName, index);
              }}
            />
          );
        }

        return (
          <SchemaFormRegularField
            key={propName}
            propName={propName}
            schema={propSchema}
            specialFields={specialFields}
            value={value[propName]}
            onChange={(nextValue) => {
              updateFieldValue(propName, nextValue as FieldValue);
            }}
          />
        );
      })}
    </div>
  );
};
