import { forwardRef, type HTMLAttributes } from 'react';

import { type HandleProps } from '@xyflow/react';

import { cn } from '@/lib/utils';

import { BaseHandle } from './base-handle';

const flexDirections = {
  top: 'flex-col',
  right: 'flex-row-reverse justify-end',
  bottom: 'flex-col-reverse justify-end',
  left: 'flex-row',
};

export const LabeledHandle = forwardRef<
  HTMLDivElement,
  HandleProps &
    HTMLAttributes<HTMLDivElement> & {
      title: string;
      handleClassName?: string;
      labelClassName?: string;
    }
>(({ className, labelClassName, handleClassName, title, position, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('relative flex items-center', flexDirections[position], className)}
    title={title}
  >
    <BaseHandle className={handleClassName} position={position} {...props} />
    <label className={cn('text-foreground px-3', labelClassName)}>{title}</label>
  </div>
));

LabeledHandle.displayName = 'LabeledHandle';
