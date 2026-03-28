'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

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
  FluxeryConfigRecord,
  FluxeryConfigValue,
  FluxerySpecialFieldContext,
  FluxerySpecialFields,
} from '../../flow-types';
import type { z } from 'zod';

type JSONSchema = z.core.JSONSchema.JSONSchema;

export type FieldValue = FluxeryConfigValue;

const getStringValue = (value: FluxeryConfigValue | undefined): string => {
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
};

export const isFieldObject = (value: unknown): value is FluxeryConfigRecord =>
  value !== null && value !== undefined && typeof value === 'object' && !Array.isArray(value);

export const getDefaultValue = (type: string | undefined): FieldValue => {
  switch (type) {
    case undefined:
      return '';
    case 'array':
      return [];
    case 'boolean':
      return false;
    case 'number':
    case 'integer':
      return 0;
    case 'object':
      return {};
    default:
      return '';
  }
};

const stringifyObjectValue = (value: FluxeryConfigValue | undefined) =>
  JSON.stringify(isFieldObject(value) ? value : {}, null, 2);

const FormFieldContainer = ({
  title,
  description,
  disabled = false,
  onRemove,
  actions,
  children,
}: {
  title: string;
  description?: string;
  disabled?: boolean;
  onRemove?: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="space-y-2 border p-3">
    <div className="flex items-center justify-between gap-2">
      <Label>{title}</Label>
      <div className="flex items-center gap-2">
        {actions}
        {onRemove === undefined ? null : (
          <Button disabled={disabled} size="sm" type="button" variant="ghost" onClick={onRemove}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
    {children}
    {description === undefined ? null : (
      <p className="text-muted-foreground text-xs">{description}</p>
    )}
  </div>
);

const StringInput = ({
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  value: FluxeryConfigValue | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) => (
  <Input
    disabled={disabled}
    placeholder={placeholder ?? 'Enter value'}
    type="text"
    value={typeof value === 'string' ? value : ''}
    onChange={(event) => {
      onChange(event.target.value);
    }}
  />
);

const NumberInput = ({
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  value: FluxeryConfigValue | undefined;
  onChange: (value: number) => void;
  placeholder?: string;
  disabled?: boolean;
}) => (
  <Input
    disabled={disabled}
    placeholder={placeholder ?? 'Enter number'}
    type="number"
    value={typeof value === 'number' ? value : ''}
    onChange={(event) => {
      const parsed = Number.parseFloat(event.target.value);
      onChange(Number.isNaN(parsed) ? 0 : parsed);
    }}
  />
);

const BooleanInput = ({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: FluxeryConfigValue | undefined;
  onChange: (value: boolean) => void;
  label?: string;
  disabled?: boolean;
}) => (
  <div className="flex items-center space-x-2">
    <Checkbox
      checked={value === true}
      disabled={disabled}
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
  disabled = false,
}: {
  value: FluxeryConfigValue | undefined;
  onChange: (value: FluxeryConfigRecord) => void;
  disabled?: boolean;
}) => {
  const [draft, setDraft] = useState(() => stringifyObjectValue(value));

  useEffect(() => {
    setDraft(stringifyObjectValue(value));
  }, [value]);

  return (
    <Textarea
      className="font-mono text-sm"
      disabled={disabled}
      placeholder={'{\n  "key": "value"\n}'}
      rows={4}
      value={draft}
      onChange={(event) => {
        const nextDraft = event.target.value;
        setDraft(nextDraft);
        try {
          const parsed = JSON.parse(nextDraft) as unknown;
          if (isFieldObject(parsed)) {
            onChange(parsed);
          }
        } catch {
          // Keep the draft visible while the user is mid-edit.
        }
      }}
    />
  );
};

const SelectField = ({
  options,
  value,
  onChange,
  placeholder,
  disabled = false,
}: {
  options: Record<string, string>;
  value: FluxeryConfigValue | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) => {
  const selectedValue = typeof value === 'string' && value !== '' ? value : undefined;

  return (
    <Select disabled={disabled} value={selectedValue} onValueChange={onChange}>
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
  schema?: JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  specialField: string;
  specialFields?: FluxerySpecialFields;
  context?: FluxerySpecialFieldContext;
  label?: string;
  disabled?: boolean;
};

const SpecialEditorField = ({
  config,
  disabled = false,
  ...props
}: SpecialFieldProps & {
  config: Extract<FluxerySpecialFields[string], { type: 'editor' }>;
}) => {
  const [open, setOpen] = useState(false);
  const EditorComponent = config.component;
  if (config.display !== 'dialog') {
    return (
      <EditorComponent context={props.context} value={props.value} onChange={props.onChange} />
    );
  }

  const title = config.dialogTitle ?? `Edit ${props.label ?? 'Value'}`;
  const description = config.dialogDescription ?? props.schema?.description;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          className="w-full justify-start"
          disabled={disabled}
          size="sm"
          type="button"
          variant="outline"
        >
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

export const SpecialFieldInput = ({
  specialFields,
  specialField,
  context,
  disabled = false,
  ...props
}: SpecialFieldProps) => {
  if (specialFields === undefined) {
    return null;
  }

  const specialFieldConfig = specialFields[specialField];
  if (specialFieldConfig === undefined) {
    return null;
  }

  if (specialFieldConfig.type === 'options') {
    const options =
      typeof specialFieldConfig.options === 'function'
        ? specialFieldConfig.options(context)
        : specialFieldConfig.options;
    return (
      <SelectField
        disabled={disabled}
        options={options}
        value={typeof props.value === 'string' ? props.value : undefined}
        onChange={(nextValue) => {
          props.onChange(nextValue);
        }}
      />
    );
  }

  return (
    <SpecialEditorField
      {...props}
      config={specialFieldConfig}
      context={context}
      disabled={disabled}
      specialField={specialField}
    />
  );
};

const InputField = ({
  schema,
  value,
  onChange,
  placeholder,
  label,
  specialFields,
  context,
  disabled = false,
}: {
  schema: JSONSchema;
  value: FluxeryConfigValue | undefined;
  onChange: (value: FluxeryConfigValue | undefined) => void;
  placeholder?: string;
  label?: string;
  specialFields?: FluxerySpecialFields;
  context?: FluxerySpecialFieldContext;
  disabled?: boolean;
}) => {
  if (
    'specialField' in schema &&
    typeof schema.specialField === 'string' &&
    schema.specialField !== ''
  ) {
    return (
      <SpecialFieldInput
        context={context}
        disabled={disabled}
        label={label}
        schema={schema}
        specialField={schema.specialField}
        specialFields={specialFields}
        value={value}
        onChange={(nextValue) => {
          onChange(nextValue as FluxeryConfigValue | undefined);
        }}
      />
    );
  }

  if (schema.type === 'string') {
    return (
      <StringInput
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    );
  }

  if (schema.type === 'number' || schema.type === 'integer') {
    return (
      <NumberInput
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    );
  }

  if (schema.type === 'boolean') {
    return (
      <BooleanInput disabled={disabled} label={placeholder} value={value} onChange={onChange} />
    );
  }

  if (schema.type === 'object') {
    return <ObjectInput disabled={disabled} value={value} onChange={onChange} />;
  }

  return (
    <Input
      disabled={disabled}
      placeholder={placeholder ?? 'Enter value'}
      type="text"
      value={getStringValue(value)}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
};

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
  context,
  disabled = false,
}: {
  propName: string;
  value: FluxeryConfigValue[];
  schema: JSONSchema;
  description?: string;
  onItemChange: (index: number, value: FluxeryConfigValue | undefined) => void;
  onItemAdd: () => void;
  onItemDelete: (index: number) => void;
  onFieldRemove?: () => void;
  specialFields?: FluxerySpecialFields;
  context?: FluxerySpecialFieldContext;
  disabled?: boolean;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  const itemKeysRef = useRef<string[]>([]);
  if (itemKeysRef.current.length > value.length) {
    itemKeysRef.current = itemKeysRef.current.slice(0, value.length);
  }
  while (itemKeysRef.current.length < value.length) {
    itemKeysRef.current.push(crypto.randomUUID());
  }

  return (
    <FormFieldContainer
      actions={
        <Button disabled={disabled} size="sm" type="button" variant="outline" onClick={onItemAdd}>
          <Plus className="mr-1 h-4 w-4" />
          Add Item
        </Button>
      }
      description={description}
      disabled={disabled}
      title={readableTitle}
      onRemove={onFieldRemove}
    >
      <div className="space-y-2">
        {value.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No items. Click &quot;Add Item&quot; to add.
          </p>
        ) : (
          value.map((item, index) => (
            <div key={itemKeysRef.current[index]} className="flex items-start gap-2">
              <div className="flex-1">
                <InputField
                  context={context}
                  disabled={disabled}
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
                disabled={disabled}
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
    </FormFieldContainer>
  );
};

export const RegularField = ({
  propName,
  value,
  onChange,
  onFieldRemove,
  schema,
  specialFields,
  context,
  disabled = false,
}: {
  propName: string;
  value: FluxeryConfigValue | undefined;
  onChange: (value: FluxeryConfigValue | undefined) => void;
  onFieldRemove?: () => void;
  schema: JSONSchema;
  specialFields?: FluxerySpecialFields;
  context?: FluxerySpecialFieldContext;
  disabled?: boolean;
}) => {
  const readableTitle = useMemo(() => createDisplayName(propName), [propName]);
  if (schema.type === undefined) {
    return null;
  }

  return (
    <FormFieldContainer
      description={schema.description}
      disabled={disabled}
      title={readableTitle}
      onRemove={onFieldRemove}
    >
      <InputField
        context={context}
        disabled={disabled}
        label={readableTitle}
        placeholder={`Enter ${readableTitle}`}
        schema={schema}
        specialFields={specialFields}
        value={value}
        onChange={onChange}
      />
    </FormFieldContainer>
  );
};

export const JsonSchemaObjectForm = ({
  schema,
  value,
  onChange,
  specialFields,
}: {
  schema: z.core.JSONSchema._JSONSchema | null | undefined;
  value: FluxeryConfigRecord;
  onChange: (value: FluxeryConfigRecord) => void;
  specialFields?: FluxerySpecialFields;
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

  const updateFieldValue = (fieldName: string, nextValue: FieldValue | undefined) => {
    onChange({ ...value, [fieldName]: nextValue });
  };

  const updateArrayItem = (fieldName: string, index: number, nextValue: FieldValue | undefined) => {
    const currentArray = Array.isArray(value[fieldName]) ? value[fieldName] : [];
    const nextArray = [...currentArray];
    nextArray[index] = nextValue ?? '';
    onChange({ ...value, [fieldName]: nextArray });
  };

  const addArrayItem = (fieldName: string, itemType: string | undefined) => {
    const currentArray = Array.isArray(value[fieldName]) ? value[fieldName] : [];
    onChange({
      ...value,
      [fieldName]: [...currentArray, getDefaultValue(itemType)],
    });
  };

  const deleteArrayItem = (fieldName: string, index: number) => {
    const currentArray = Array.isArray(value[fieldName]) ? value[fieldName] : [];
    onChange({
      ...value,
      [fieldName]: currentArray.filter((_, itemIndex) => itemIndex !== index),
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
            Array.isArray(itemsSchema)
          ) {
            return null;
          }

          return (
            <ArrayField
              key={propName}
              description={propSchema.description}
              propName={propName}
              schema={itemsSchema}
              specialFields={specialFields}
              value={Array.isArray(value[propName]) ? value[propName] : []}
              onItemAdd={() => {
                addArrayItem(propName, itemsSchema.type);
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
          <RegularField
            key={propName}
            propName={propName}
            schema={propSchema}
            specialFields={specialFields}
            value={value[propName]}
            onChange={(nextValue) => {
              updateFieldValue(propName, nextValue);
            }}
          />
        );
      })}
    </div>
  );
};
