import {
  forwardRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
  type HTMLAttributes,
  useState,
} from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@fluxery/design-system/components/tooltip';
import { cn } from '@fluxery/design-system/lib/utils';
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
      connectable?: boolean;
      tooltipContent?: React.ReactNode;
      tooltipEnabled?: boolean;
    } & RefAttributes<HTMLDivElement>
> = forwardRef<
  HTMLDivElement,
  HandleProps &
    HTMLAttributes<HTMLDivElement> & {
      title: string;
      handleClassName?: string;
      labelClassName?: string;
      connectable?: boolean;
      tooltipContent?: React.ReactNode;
      tooltipEnabled?: boolean;
    }
>(
  (
    {
      className,
      labelClassName,
      handleClassName,
      title,
      position,
      connectable = true,
      tooltipEnabled = true,
      tooltipContent,
      ...props
    },
    ref,
  ) => {
    const [tooltipDisplayed, setTooltipDisplayed] = useState(false);
    return (
      <div
        ref={ref}
        className={cn('relative flex items-center', flexDirections[position], className)}
        title={title}
      >
        {connectable === true && (
          <BaseHandle className={handleClassName} position={position} {...props} />
        )}
        <Tooltip
          open={tooltipDisplayed}
          onOpenChange={(open) => {
            if (!tooltipEnabled && open) {
              return;
            }
            setTooltipDisplayed(open);
          }}
        >
          <TooltipTrigger>
            <label
              className={cn(
                'text-foreground px-3',
                labelClassName,
                `${tooltipDisplayed ? 'underline' : ''}`,
              )}
            >
              {title}
            </label>
          </TooltipTrigger>
          <TooltipContent>{tooltipContent}</TooltipContent>
        </Tooltip>
      </div>
    );
  },
);

LabeledHandle.displayName = 'LabeledHandle';
