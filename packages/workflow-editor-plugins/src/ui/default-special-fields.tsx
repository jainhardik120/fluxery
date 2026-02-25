'use client';

import { toObjectSchema, type NodeSchemaLike } from '@hardik-jain/workflow-editor-core';

import { CronBuilder } from './cron-builder';
import { WorkflowCodeEditor } from './workflow-code-editor';

import type {
  WorkflowEditorSpecialFieldRendererProps,
  WorkflowEditorSpecialFields,
} from '@hardik-jain/workflow-editor-ui/internal/flow-context';

const DIALOG_CODE_EDITOR_HEIGHT = 380;

const CodeEditorSpecialField = ({
  value,
  onChange,
  context,
}: WorkflowEditorSpecialFieldRendererProps) => {
  const fieldConfig = context?.field?.specialFieldConfig;
  const configuration = context?.configuration ?? {};
  const inputSchemaField =
    typeof fieldConfig?.inputSchemaField === 'string' ? fieldConfig.inputSchemaField : undefined;
  const outputSchemaField =
    typeof fieldConfig?.outputSchemaField === 'string' ? fieldConfig.outputSchemaField : undefined;

  const inputSchema = toObjectSchema(
    inputSchemaField === undefined
      ? undefined
      : (configuration[inputSchemaField] as NodeSchemaLike | undefined),
  );
  const outputSchema = toObjectSchema(
    outputSchemaField === undefined
      ? undefined
      : (configuration[outputSchemaField] as NodeSchemaLike | undefined),
  );

  return (
    <WorkflowCodeEditor
      height={DIALOG_CODE_EDITOR_HEIGHT}
      inputSchema={inputSchema}
      outputSchema={outputSchema}
      theme={context?.theme === 'dark' ? 'vs-dark' : 'light'}
      value={typeof value === 'string' ? value : ''}
      onChange={(nextCode) => {
        onChange(nextCode);
      }}
    />
  );
};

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

export const defaultFlowSpecialFields = {
  codeEditor: {
    type: 'editor',
    component: CodeEditorSpecialField,
    display: 'dialog',
    dialogTitle: 'Code Editor',
    dialogDescription: 'Write JavaScript/TypeScript for this node.',
  },
  cronBuilder: {
    type: 'editor',
    component: CronBuilderSpecialField,
    display: 'dialog',
    dialogTitle: 'Cron Builder',
    dialogDescription: 'Configure the cron schedule.',
  },
} satisfies WorkflowEditorSpecialFields;
