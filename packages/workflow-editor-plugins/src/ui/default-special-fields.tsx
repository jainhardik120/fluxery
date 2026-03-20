'use client';

import { Button } from '@hardik-jain/ui/components/button';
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
  const resetValue =
    typeof context?.field?.defaultValue === 'string' ? context.field.defaultValue : '';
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
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          disabled={(typeof value === 'string' ? value : '') === resetValue}
          size="sm"
          type="button"
          variant="outline"
          onClick={() => {
            onChange(resetValue);
          }}
        >
          Reset
        </Button>
      </div>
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
    </div>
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
