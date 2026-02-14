'use client';

import { useCallback, useEffect, useRef } from 'react';

import { Editor, type Monaco } from '@monaco-editor/react';
import { cn } from '@workspace/ui/lib/utils';

import type { editor as monacoEditor, IRange } from 'monaco-editor';
import type { JSONSchema } from 'zod/v4/core';

import { jsonSchemaToTypeString } from '../core/schema/json-schema-to-type-string';

export interface WorkflowCodeEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  inputSchema?: JSONSchema._JSONSchema;
  outputSchema?: JSONSchema._JSONSchema;
  theme?: 'vs-dark' | 'light';
  height?: string | number;
  width?: string | number;
  className?: string;
}

const INDENTATION = '    ';
const SPACES = 4;

const PREFIX_LINES = [
  '(input: __InputType): __OutputType => {',
  `${INDENTATION}// Your code goes here`,
  '',
];
const SUFFIX_LINES = ['', '}'];
const PREFIX = PREFIX_LINES.join('\n');
const SUFFIX = SUFFIX_LINES.join('\n');

const extractBody = (fullText: string): string => {
  const prefixLen = PREFIX.length;
  const suffixLen = SUFFIX.length;
  const body = fullText.slice(prefixLen, fullText.length - suffixLen);
  return body
    .split('\n')
    .map((line) => {
      if (line.startsWith(INDENTATION)) return line.slice(SPACES);
      return line;
    })
    .join('\n');
};

const generateTypeDeclaration = (
  inputSchema?: JSONSchema._JSONSchema,
  outputSchema?: JSONSchema._JSONSchema,
): string => {
  const inputType =
    inputSchema != null ? jsonSchemaToTypeString(inputSchema) : 'Record<string, unknown>';

  const outputType = outputSchema != null ? jsonSchemaToTypeString(outputSchema) : 'unknown';

  return `
type __InputType = ${inputType};
type __OutputType = ${outputType};
`;
};

const buildFullDocument = (
  bodyCode: string,
  inputSchema?: JSONSchema._JSONSchema,
  outputSchema?: JSONSchema._JSONSchema,
): string => {
  const indented = bodyCode
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : `${INDENTATION}${line}`))
    .join('\n');
  const typeDeclaration = generateTypeDeclaration(inputSchema, outputSchema);
  const indentedTypeDecl = typeDeclaration
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : `* ${line}`))
    .join('\n');
  return `/*${indentedTypeDecl}*/\n\n${PREFIX}${indented}${SUFFIX}`;
};

export const WorkflowCodeEditor = ({
  value = '',
  onChange,
  inputSchema,
  outputSchema,
  theme = 'vs-dark',
  height = '400px',
  width = '100%',
  className,
}: WorkflowCodeEditorProps) => {
  const editorRef = useRef<monacoEditor.IStandaloneCodeEditor | null>(null);
  const isInternalUpdate = useRef(false);
  const valueRef = useRef(value);

  const getEditableRange = useCallback((model: monacoEditor.ITextModel): IRange => {
    const prefixLineCount = PREFIX_LINES.length;
    const totalLines = model.getLineCount() as number;
    const suffixLineCount = SUFFIX_LINES.length;

    const startLine = prefixLineCount;
    const startCol = (PREFIX_LINES[prefixLineCount - 1] ?? '').length + 1;

    const endLine = totalLines - suffixLineCount + 1;
    const endCol = (model.getLineContent(endLine) as string).length + 1;

    return {
      startLineNumber: startLine,
      startColumn: startCol,
      endLineNumber: endLine,
      endColumn: endCol,
    };
  }, []);

  const TS_DIAG_RETURN_OUTSIDE_FUNCTION = 1108;
  const TS_DIAG_CANNOT_FIND_MODULE = 2307;
  const TS_DIAG_EXPECTED_SEMICOLON = 1005;

  /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
  const handleBeforeMount = useCallback(
    (monaco: Monaco) => {
      const typeDeclaration = generateTypeDeclaration(inputSchema, outputSchema);
      monaco.languages.typescript.typescriptDefaults.addExtraLib(
        typeDeclaration,
        'ts:workflow-types.d.ts',
      );
      monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ESNext,
        module: monaco.languages.typescript.ModuleKind.ESNext,
        lib: ['esnext'],
        strict: true,
        noEmit: true,
        allowJs: true,
        moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      });
      monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
        diagnosticCodesToIgnore: [
          TS_DIAG_RETURN_OUTSIDE_FUNCTION,
          TS_DIAG_CANNOT_FIND_MODULE,
          TS_DIAG_EXPECTED_SEMICOLON,
        ],
      });
    },
    [inputSchema, outputSchema],
  );

  const handleEditorDidMount = useCallback(
    (editor: monacoEditor.IStandaloneCodeEditor) => {
      editorRef.current = editor;

      const model = editor.getModel();
      if (model == null) return;

      editor.onDidChangeModelContent(() => {
        if (isInternalUpdate.current) return;

        const currentText = model.getValue();
        const fullDoc = buildFullDocument(valueRef.current, inputSchema, outputSchema);

        if (!currentText.startsWith(PREFIX) || !currentText.endsWith(SUFFIX)) {
          isInternalUpdate.current = true;
          model.setValue(fullDoc);
          isInternalUpdate.current = false;
          return;
        }

        const body = extractBody(currentText);
        onChange?.(body);
      });

      const editableRange = getEditableRange(model);
      editor.setPosition({
        lineNumber: editableRange.startLineNumber,
        column: editableRange.startColumn,
      });
      editor.focus();
    },
    [onChange, getEditableRange, inputSchema, outputSchema],
  );

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor == null) return;
    const model = editor.getModel();
    if (model == null) return;

    const currentBody = extractBody(model.getValue());
    if (currentBody === value) return;

    const fullDoc = buildFullDocument(value, inputSchema, outputSchema);
    isInternalUpdate.current = true;
    model.setValue(fullDoc);
    isInternalUpdate.current = false;
  }, [value, inputSchema, outputSchema]);

  const fullDocument = buildFullDocument(value, inputSchema, outputSchema);

  return (
    <div className={cn('border-input w-full overflow-hidden rounded-md border', className)}>
      <Editor
        beforeMount={handleBeforeMount}
        defaultValue={fullDocument}
        height={height}
        language="typescript"
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
          renderLineHighlight: 'gutter',
          folding: false,
          glyphMargin: false,
          contextmenu: true,
        }}
        path="file:///workflow.ts"
        theme={theme}
        width={width}
        onMount={handleEditorDidMount}
      />
    </div>
  );
};
