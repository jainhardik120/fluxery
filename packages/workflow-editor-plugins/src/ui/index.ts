'use client';

import { CronBuilder } from './cron-builder';
import { WorkflowCodeEditor } from './workflow-code-editor';

import type { WorkflowEditorFieldEditors } from '@hardik-jain/workflow-editor-ui/internal/flow-context';

export { SidebarRunsTab } from './sidebar/runs/sidebar-runs-tab';
export type { SidebarRunsTabProps } from './sidebar/runs/sidebar-runs-tab';
export { CronBuilder } from './cron-builder';
export { WorkflowCodeEditor } from './workflow-code-editor';

export const defaultFlowFieldEditors: WorkflowEditorFieldEditors = {
  codeEditor: WorkflowCodeEditor,
  cronBuilder: CronBuilder,
};
