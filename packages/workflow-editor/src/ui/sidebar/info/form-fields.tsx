'use client';

import { useMemo } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { Checkbox } from '@hardik-jain/ui/components/checkbox';
import { Input } from '@hardik-jain/ui/components/input';
import { Label } from '@hardik-jain/ui/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hardik-jain/ui/components/select';
import { Textarea } from '@hardik-jain/ui/components/textarea';
import { Plus, Trash2, X } from 'lucide-react';

import type { SpecialFields } from '../../../types';
import type { z } from 'zod';

import { createDisplayName } from '../../../core/utils';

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

export type FormData = Record<string, FieldValue>;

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
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

type SpecialFieldProps = {
  schema: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  specialField: string;
  specialFields?: SpecialFields;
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

const SpecialField = (props: SpecialFieldProps) => {
  if (props.specialFields === undefined) {
    return null;
  }
  const specialFieldConfig = props.specialFields[props.specialField];
  if (specialFieldConfig === undefined) {
    return null;
  }
  const query = specialFieldConfig.options;
  if (typeof query !== 'function') {
    return <FixedSpecialField {...props} options={query} />;
  }
  if (typeof query === 'function') {
    return <QueriedSpecialField {...props} query={query} />;
  }

  return null;
};

// ---------------------------------------------------------------------------
// Generic InputField (delegates to the right primitive)
// ---------------------------------------------------------------------------

export const InputField = ({
  schema,
  value,
  onChange,
  placeholder,
  specialFields,
}: {
  schema: z.core.JSONSchema.JSONSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  placeholder?: string;
  specialFields?: SpecialFields;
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
  specialFields?: SpecialFields;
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
  specialFields?: SpecialFields;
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

export const FieldAddSelector = ({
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
