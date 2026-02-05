import {
  forwardRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
  type HTMLAttributes,
} from 'react';

import { cn } from '@workspace/ui/lib/utils';
import { type OnConnect, type HandleProps } from '@xyflow/react';

import { BaseHandle } from './base-handle';

const flexDirections = {
  top: 'flex-col',
  right: 'flex-row-reverse justify-end',
  bottom: 'flex-col-reverse justify-end',
  left: 'flex-row',
};

export const LabeledHandle: ForwardRefExoticComponent<
  HandleProps &
    Omit<HTMLAttributes<HTMLDivElement>, 'id'> & {
      onConnect?: OnConnect;
    } & HTMLAttributes<HTMLDivElement> & {
      title: string;
      handleClassName?: string;
      labelClassName?: string;
    } & RefAttributes<HTMLDivElement>
> = forwardRef<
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
