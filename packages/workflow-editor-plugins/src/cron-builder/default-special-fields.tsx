'use client';

import { CronBuilder } from './cron-builder';

import type {
  WorkflowEditorSpecialFieldRendererProps,
  WorkflowEditorSpecialFields,
} from '@hardik-jain/workflow-editor-ui/internal/flow-context';

const CronBuilderSpecialField = ({ value, onChange }: WorkflowEditorSpecialFieldRendererProps) => {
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
} satisfies WorkflowEditorSpecialFields;
