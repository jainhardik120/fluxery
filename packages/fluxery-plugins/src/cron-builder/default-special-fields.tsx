'use client';

import { CronBuilder } from './cron-builder';

import type {
  FluxerySpecialFieldRendererProps,
  FluxerySpecialFields,
} from '@fluxery/ui/internal/flow-context';

const CronBuilderSpecialField = ({ value, onChange }: FluxerySpecialFieldRendererProps) => {
  return (
    <CronBuilder
      defaultValue={typeof value === 'string' ? value : ''}
      onChange={(nextCron) => {
        onChange(nextCron);
      }}
    />
  );
};

export const cronBuilderSpecialField = {
  cronBuilder: {
    type: 'editor',
    component: CronBuilderSpecialField,
    display: 'dialog',
    dialogTitle: 'Cron Builder',
    dialogDescription: 'Configure the cron schedule.',
  },
} satisfies FluxerySpecialFields;
