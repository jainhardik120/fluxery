import { codeEditorSpecialField } from '@hardik-jain/workflow-editor-plugins/code-runner';
import { cronBuilderSpecialField } from '@hardik-jain/workflow-editor-plugins/cron-builder';

import type { WorkflowEditorSpecialFields } from '@hardik-jain/workflow-editor-ui/internal/flow-context';

export const specialFields = {
  ...cronBuilderSpecialField,
  ...codeEditorSpecialField,
  example: {
    type: 'options',
    options: { key1: 'value1', key2: 'value2' },
  },
} satisfies WorkflowEditorSpecialFields;

type SpecialField = keyof typeof specialFields;

declare module 'zod' {
  interface GlobalMeta {
    specialField?: SpecialField;
  }
}
