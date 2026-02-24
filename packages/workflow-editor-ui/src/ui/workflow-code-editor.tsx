'use client';

import { useCallback, useEffect, useRef } from 'react';

import { cn } from '@hardik-jain/ui/lib/utils';
import { jsonSchemaToTypeString } from '@hardik-jain/workflow-editor-core';
import { Editor } from '@monaco-editor/react';

import type { editor as monacoEditor, IRange } from 'monaco-editor';
import type { JSONSchema } from 'zod/v4/core';

type MonacoTypeScriptApi = {
  languages: {
    typescript: {
      ScriptTarget: {
        ESNext: number;
      };
      ModuleKind: {
        ESNext: number;
      };
      ModuleResolutionKind: {
        NodeJs: number;
      };
      typescriptDefaults: {
        addExtraLib: (content: string, filePath?: string) => { dispose: () => void };
        setCompilerOptions: (options: Record<string, unknown>) => void;
        setDiagnosticsOptions: (options: { diagnosticCodesToIgnore: number[] }) => void;
      };
    };
  };
};

interface WorkflowCodeEditorProps {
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

const getBodyBounds = (fullText: string): { start: number; end: number } | null => {
  const prefixStart = fullText.indexOf(PREFIX);
  if (prefixStart === -1) return null;

  const bodyStart = prefixStart + PREFIX.length;
  const suffixStart = fullText.lastIndexOf(SUFFIX);
  if (suffixStart === -1 || suffixStart < bodyStart) return null;

  return { start: bodyStart, end: suffixStart };
};

const extractBody = (fullText: string): string => {
  const bodyBounds = getBodyBounds(fullText);
  if (bodyBounds == null) return '';

  const body = fullText.slice(bodyBounds.start, bodyBounds.end);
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
  const monacoRef = useRef<MonacoTypeScriptApi | null>(null);
  const typesLibDisposableRef = useRef<{ dispose: () => void } | null>(null);
  const isInternalUpdate = useRef(false);
  const valueRef = useRef(value);

  const getEditableRange = useCallback((model: monacoEditor.ITextModel): IRange => {
    const bodyBounds = getBodyBounds(model.getValue());
    if (bodyBounds == null) {
      return {
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 1,
      };
    }

    const start = model.getPositionAt(bodyBounds.start);
    const end = model.getPositionAt(bodyBounds.end);

    return {
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    };
  }, []);

  const TS_DIAG_RETURN_OUTSIDE_FUNCTION = 1108;
  const TS_DIAG_CANNOT_FIND_MODULE = 2307;
  const TS_DIAG_EXPECTED_SEMICOLON = 1005;

  const syncTypeDeclarations = useCallback(
    (monaco: MonacoTypeScriptApi) => {
      typesLibDisposableRef.current?.dispose();
      const typeDeclaration = generateTypeDeclaration(inputSchema, outputSchema);
      typesLibDisposableRef.current = monaco.languages.typescript.typescriptDefaults.addExtraLib(
        typeDeclaration,
        'ts:workflow-types.d.ts',
      );
    },
    [inputSchema, outputSchema],
  );

  const handleBeforeMount = useCallback(
    (monaco: unknown) => {
      const monacoApi = monaco as MonacoTypeScriptApi;
      monacoRef.current = monacoApi;
      syncTypeDeclarations(monacoApi);
      monacoApi.languages.typescript.typescriptDefaults.setCompilerOptions({
        target: monacoApi.languages.typescript.ScriptTarget.ESNext,
        module: monacoApi.languages.typescript.ModuleKind.ESNext,
        lib: ['esnext'],
        strict: true,
        noEmit: true,
        allowJs: true,
        moduleResolution: monacoApi.languages.typescript.ModuleResolutionKind.NodeJs,
      });
      monacoApi.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
        diagnosticCodesToIgnore: [
          TS_DIAG_RETURN_OUTSIDE_FUNCTION,
          TS_DIAG_CANNOT_FIND_MODULE,
          TS_DIAG_EXPECTED_SEMICOLON,
        ],
      });
    },
    [syncTypeDeclarations],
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

        if (getBodyBounds(currentText) == null) {
          isInternalUpdate.current = true;
          model.setValue(fullDoc);
          isInternalUpdate.current = false;
          return;
        }

        const body = extractBody(currentText);
        if (body === valueRef.current) return;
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
    const monaco = monacoRef.current;
    if (monaco == null) return;
    syncTypeDeclarations(monaco);
  }, [syncTypeDeclarations]);

  useEffect(
    () => () => {
      typesLibDisposableRef.current?.dispose();
      typesLibDisposableRef.current = null;
    },
    [],
  );

  useEffect(() => {
    const editor = editorRef.current;
    if (editor == null) return;
    const model = editor.getModel();
    if (model == null) return;

    const fullDoc = buildFullDocument(value, inputSchema, outputSchema);
    if (model.getValue() === fullDoc) return;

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
