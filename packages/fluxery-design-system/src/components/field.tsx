/* eslint-disable react/no-array-index-key */
'use client';

import { useMemo } from 'react';

import { cva, type VariantProps } from 'class-variance-authority';

import { Label } from './label';
import { Separator } from './separator';

import { cn } from '../lib/utils';

/** Semantic wrapper for a group of related form controls. */
const FieldSet = ({ className, ...props }: React.ComponentProps<'fieldset'>) => (
  <fieldset
    className={cn(
      'flex flex-col gap-4 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
      className,
    )}
    data-slot="field-set"
    {...props}
  />
);

/** Legend/label text for a `FieldSet`, with size variants for compact layouts. */
const FieldLegend = ({
  className,
  variant = 'legend',
  ...props
}: React.ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) => (
  <legend
    className={cn(
      'mb-2.5 font-medium data-[variant=label]:text-xs data-[variant=legend]:text-sm',
      className,
    )}
    data-slot="field-legend"
    data-variant={variant}
    {...props}
  />
);

/** Vertical stack for multiple `Field` rows or checkbox/radio collections. */
const FieldGroup = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'group/field-group @container/field-group flex w-full flex-col gap-5 data-[slot=checkbox-group]:gap-3 [&>[data-slot=field-group]]:gap-4',
      className,
    )}
    data-slot="field-group"
    {...props}
  />
);

const fieldVariants = cva('data-[invalid=true]:text-destructive gap-2 group/field flex w-full', {
  variants: {
    orientation: {
      vertical: 'flex-col [&>*]:w-full [&>.sr-only]:w-auto',
      horizontal:
        'flex-row items-center [&>[data-slot=field-label]]:flex-auto has-[>[data-slot=field-content]]:items-start has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
      responsive:
        'flex-col [&>*]:w-full [&>.sr-only]:w-auto @md/field-group:flex-row @md/field-group:items-center @md/field-group:[&>*]:w-auto @md/field-group:[&>[data-slot=field-label]]:flex-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
    },
  },
  defaultVariants: {
    orientation: 'vertical',
  },
});

/**
 * Core layout primitive for a label/control/description cluster.
 *
 * Orientation can switch between stacked, inline, and responsive two-column
 * layouts without changing the child structure.
 */
const Field = ({
  className,
  orientation = 'vertical',
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof fieldVariants>) => (
  <div
    className={cn(fieldVariants({ orientation }), className)}
    data-orientation={orientation}
    data-slot="field"
    role="group"
    {...props}
  />
);

/** Content column for descriptions, errors, and secondary field metadata. */
const FieldContent = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn('group/field-content flex flex-1 flex-col gap-0.5 leading-snug', className)}
    data-slot="field-content"
    {...props}
  />
);

/** Label wrapper that adapts styling for nested selectable controls. */
const FieldLabel = ({ className, ...props }: React.ComponentProps<typeof Label>) => (
  <Label
    className={cn(
      'has-data-checked:bg-primary/5 has-data-checked:border-primary dark:has-data-checked:bg-primary/10 group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50 has-[>[data-slot=field]]:rounded-none has-[>[data-slot=field]]:border [&>*]:data-[slot=field]:p-2',
      'has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col',
      className,
    )}
    data-slot="field-label"
    {...props}
  />
);

/** Compact title row used inside `FieldLabel` or `FieldContent`. */
const FieldTitle = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex w-fit items-center gap-2 text-xs/relaxed leading-snug group-data-[disabled=true]/field:opacity-50',
      className,
    )}
    data-slot="field-label"
    {...props}
  />
);

/** Secondary helper text for a field, including inline link styling. */
const FieldDescription = ({ className, ...props }: React.ComponentProps<'p'>) => (
  <p
    className={cn(
      'text-muted-foreground text-left text-xs/relaxed leading-normal font-normal group-has-[[data-orientation=horizontal]]/field:text-balance [[data-variant=legend]+&]:-mt-1.5',
      'last:mt-0 nth-last-2:-mt-1',
      '[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4',
      className,
    )}
    data-slot="field-description"
    {...props}
  />
);

/** Visual separator between field sections, with optional centered content. */
const FieldSeparator = ({
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  children?: React.ReactNode;
}) => (
  <div
    className={cn(
      'relative -my-2 h-5 text-xs group-data-[variant=outline]/field-group:-mb-2',
      className,
    )}
    data-content={children !== undefined && children !== null}
    data-slot="field-separator"
    {...props}
  >
    <Separator className="absolute inset-0 top-1/2" />
    {children !== undefined && children !== null ? (
      <span
        className="text-muted-foreground bg-background relative mx-auto block w-fit px-2"
        data-slot="field-separator-content"
      >
        {children}
      </span>
    ) : null}
  </div>
);

/**
 * Renders either explicit error content or a de-duplicated list derived from
 * validation error objects.
 */
const FieldError = ({
  className,
  children,
  errors,
  ...props
}: React.ComponentProps<'div'> & {
  errors?: Array<{ message?: string } | undefined>;
}) => {
  const content = useMemo((): React.ReactNode => {
    if (children !== undefined && children !== null) {
      return children;
    }

    if ((errors?.length ?? 0) === 0) {
      return null;
    }

    const uniqueErrors = [
      ...new Map(errors?.map((error) => [error?.message, error]) ?? []).values(),
    ];

    if (uniqueErrors.length === 1) {
      return uniqueErrors[0]?.message ?? null;
    }

    return (
      <ul className="ml-4 flex list-disc flex-col gap-1">
        {uniqueErrors.map((error, index) =>
          error?.message !== undefined && error.message !== '' ? (
            <li key={index}>{error.message}</li>
          ) : null,
        )}
      </ul>
    );
  }, [children, errors]);

  if (content === undefined || content === null) {
    return null;
  }

  return (
    <div
      className={cn('text-destructive text-xs font-normal', className)}
      data-slot="field-error"
      role="alert"
      {...props}
    >
      {content}
    </div>
  );
};

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
};
