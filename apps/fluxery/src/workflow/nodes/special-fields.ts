import { codeEditorSpecialField } from '@fluxery/plugins/code-runner';
import { cronBuilderSpecialField } from '@fluxery/plugins/cron-builder';
import { jsonEmailSpecialField } from '@fluxery/plugins/email';
import { eventTriggerSpecialField } from '@fluxery/plugins/triggers';
import { jsonEditorSpecialField, type FluxerySpecialFields } from '@fluxery/ui';

export const specialFields = {
  ...cronBuilderSpecialField,
  ...codeEditorSpecialField,
  ...jsonEmailSpecialField,
  ...eventTriggerSpecialField,
  ...jsonEditorSpecialField,
  example: {
    type: 'options',
    options: { key1: 'value1', key2: 'value2' },
  },
} satisfies FluxerySpecialFields;

type SpecialField = keyof typeof specialFields;

declare module 'zod' {
  interface GlobalMeta {
    specialField?: SpecialField;
  }
}
