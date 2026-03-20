import { codeEditorSpecialField } from '@fluxery/plugins/code-runner';
import { cronBuilderSpecialField } from '@fluxery/plugins/cron-builder';

import type { WorkflowEditorSpecialFields } from '@fluxery/ui/internal/flow-context';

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
