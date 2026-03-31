'use client';

import { JsonEmailEditor } from './json-email-editor';

import type { FluxerySpecialFields } from '@fluxery/ui';

export const jsonEmailSpecialField = {
  jsonEmailEditor: {
    type: 'editor',
    component: JsonEmailEditor,
    display: 'dialog',
    dialogTitle: 'JSON Email Editor',
    dialogDescription:
      'Edit the email template JSON, save demo data, and preview the rendered result.',
  },
} satisfies FluxerySpecialFields;
