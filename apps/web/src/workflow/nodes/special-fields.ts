import { defaultFlowSpecialFields } from '@hardik-jain/workflow-editor-plugins/ui';

import type { WorkflowEditorSpecialFields } from '@hardik-jain/workflow-editor-ui/internal/flow-context';

export const specialFields = {
  ...defaultFlowSpecialFields,
  example: {
    type: 'options',
    options: { key1: 'value1', key2: 'value2' },
  },
} as const satisfies WorkflowEditorSpecialFields;

type SpecialField = keyof typeof specialFields;

declare module 'zod' {
  interface GlobalMeta {
    specialField?: SpecialField;
  }
}
