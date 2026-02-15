import type { ComponentPropsWithoutRef } from 'react';

import { Button } from '@hardik-jain/ui/components/button';
import { ArrowLeftRight } from 'lucide-react';

import { useFlow } from '../flow-context';

export const AutoLayoutButton = (props: ComponentPropsWithoutRef<typeof Button>) => {
  const { onLayout } = useFlow();
  return (
    <Button
      size="icon"
      title="Auto layout"
      variant="outline"
      {...props}
      onClick={(e) => {
        void onLayout();
        props.onClick?.(e);
      }}
    >
      {props.children ?? <ArrowLeftRight className="h-4 w-4" />}
    </Button>
  );
};
