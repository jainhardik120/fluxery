'use client';

import { useCallback, useRef } from 'react';

import { Editor, type Monaco } from '@monaco-editor/react';
import { cn } from '@workspace/ui/lib/utils';
import { editor as monacoEditor, type IRange } from 'monaco-editor';

/**
 * Represents a Zod-like schema shape for generating type declarations.
 * Each key maps to a field type string (e.g. "string", "number", "boolean",
 * "string[]", "{ nested: string }").
 */
export type InputFieldType = string;
export type InputSchemaShape = Record<string, InputFieldType>;

export interface WorkflowCodeEditorProps {
  /** The code inside the function body (just the user-editable part) */
  value?: string;
  /** Called with the function body code whenever the user edits it */
  onChange?: (value: string) => void;
  /** Schema shape describing the `input` parameter, used to generate type hints */
  inputSchema?: InputSchemaShape;
  /** Schema shape describing the expected return type */
  outputSchema?: InputSchemaShape;
  /** Editor theme */
  theme?: 'vs-dark' | 'light';
  /** Height of the editor */
  height?: string | number;
  /** Width of the editor */
  width?: string | number;
  /** Additional class names */
  className?: string;
}

// Lines that form the read-only prefix (before editable area)
const PREFIX_LINES = ['(input) => {', '  '];
// Lines that form the read-only suffix (after editable area)
const SUFFIX_LINES = ['', '}'];

const PREFIX = PREFIX_LINES.join('\n');
const SUFFIX = SUFFIX_LINES.join('\n');

/**
 * Build the complete document from the user's function body code.
 */
const buildFullDocument = (bodyCode: string): string => {
  // Indent each line of user code by 2 spaces
  const indented = bodyCode
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : `  ${line}`))
    .join('\n');
  return `${PREFIX}${indented}${SUFFIX}`;
};

/**
 * Extract the user's function body from the full document.
 * Strips the prefix/suffix and removes the 2-space indentation.
 */
const extractBody = (fullText: string): string => {
  const prefixLen = PREFIX.length;
  const suffixLen = SUFFIX.length;
  const body = fullText.slice(prefixLen, fullText.length - suffixLen);
  return body
    .split('\n')
    .map((line) => {
      // Remove exactly 2 leading spaces of indentation (our wrapper indent)
      if (line.startsWith('  ')) return line.slice(2);
      return line;
    })
    .join('\n');
};

/**
 * Generate TypeScript type declarations for the input parameter
 * so Monaco provides intellisense.
 */
const generateTypeDeclaration = (
  inputSchema?: InputSchemaShape,
  outputSchema?: InputSchemaShape,
): string => {
  const inputType =
    inputSchema != null
      ? `{ ${Object.entries(inputSchema)
          .map(([key, type]) => `${key}: ${type}`)
          .join('; ')} }`
      : 'Record<string, unknown>';

  const outputType =
    outputSchema != null
      ? `{ ${Object.entries(outputSchema)
          .map(([key, type]) => `${key}: ${type}`)
          .join('; ')} }`
      : 'unknown';

  return `
declare const input: ${inputType};
type __OutputType = ${outputType};
`;
};

/**
 * A Monaco-based code editor that constrains user editing to only
 * the function body of `(input) => { ... }`.
 *
 * The prefix `(input) => {` and suffix `}` are rendered as read-only
 * decorations. The user can only edit the code inside the function body.
 *
 * Provides TypeScript intellisense for the `input` parameter based on
 * the provided schema shapes.
 *
 * @example
 * ```tsx
 * <WorkflowCodeEditor
 *   value="return input.value * 2;"
 *   onChange={(code) => setCode(code)}
 *   inputSchema={{ value: 'number', label: 'string' }}
 *   outputSchema={{ result: 'number' }}
 *   theme="vs-dark"
 * />
 * ```
 */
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

  /**
   * Calculate the editable range — the region between prefix and suffix.
   */
  const getEditableRange = useCallback((model: monacoEditor.ITextModel): IRange => {
    const prefixLineCount = PREFIX_LINES.length;
    const totalLines = model.getLineCount() as number;
    const suffixLineCount = SUFFIX_LINES.length;

    // Editable region starts at the end of the prefix (line 2, col 3 = after "  ")
    const startLine = prefixLineCount;
    const startCol = (PREFIX_LINES[prefixLineCount - 1] ?? '').length + 1;

    // Editable region ends at the start of the suffix
    const endLine = totalLines - suffixLineCount + 1;
    const endCol = (model.getLineContent(endLine) as string).length + 1;

    return {
      startLineNumber: startLine,
      startColumn: startCol,
      endLineNumber: endLine,
      endColumn: endCol,
    };
  }, []);

  /**
   * Apply read-only decorations to the prefix and suffix regions.
   */
  const applyDecorations = useCallback(
    (editor: monacoEditor.IStandaloneCodeEditor, model: monacoEditor.ITextModel) => {
      const totalLines = model.getLineCount() as number;
      const prefixLineCount = PREFIX_LINES.length;
      const suffixLineCount = SUFFIX_LINES.length;

      editor.createDecorationsCollection([
        // Prefix decoration (read-only visual styling)
        {
          range: {
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: prefixLineCount,
            endColumn: (PREFIX_LINES[prefixLineCount - 1] ?? '').length + 1,
          },
          options: {
            inlineClassName: 'workflow-readonly-decoration',
            stickiness: monacoEditor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        },
        // Suffix decoration (read-only visual styling)
        {
          range: {
            startLineNumber: totalLines - suffixLineCount + 1,
            startColumn: 1,
            endLineNumber: totalLines,
            endColumn: (model.getLineContent(totalLines) as string).length + 1,
          },
          options: {
            inlineClassName: 'workflow-readonly-decoration',
            stickiness: monacoEditor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        },
      ]);
    },
    [],
  );

  /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access -- monaco-editor types don't resolve in eslint */
  const handleEditorDidMount = useCallback(
    (editor: monacoEditor.IStandaloneCodeEditor, monaco: Monaco) => {
      editorRef.current = editor;

      // Add type declarations for intellisense
      const typeDeclaration = generateTypeDeclaration(inputSchema, outputSchema);
      monaco.languages.typescript.typescriptDefaults.addExtraLib(
        typeDeclaration,
        'ts:workflow-types.d.ts',
      );

      // TypeScript diagnostic codes to ignore in the constrained editor context
      const TS_DIAG_RETURN_OUTSIDE_FUNCTION = 1108;
      const TS_DIAG_CANNOT_FIND_MODULE = 2307;
      const TS_DIAG_EXPECTED_SEMICOLON = 1005;

      // Configure TypeScript compiler options for a good editing experience
      monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
        target: monaco.languages.typescript.ScriptTarget.ESNext,
        module: monaco.languages.typescript.ModuleKind.ESNext,
        lib: ['esnext'],
        strict: true,
        noEmit: true,
        allowJs: true,
        // Disable module resolution since user code runs in a sandbox
        moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      });

      // Disable certain diagnostics that aren't relevant in the constrained context
      monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
        diagnosticCodesToIgnore: [
          TS_DIAG_RETURN_OUTSIDE_FUNCTION,
          TS_DIAG_CANNOT_FIND_MODULE,
          TS_DIAG_EXPECTED_SEMICOLON,
        ],
      });

      const model = editor.getModel();
      if (model == null) return;

      // Apply visual decorations
      applyDecorations(editor, model);

      // Constrain cursor to editable range
      editor.onDidChangeCursorPosition((e: monacoEditor.ICursorPositionChangedEvent) => {
        const editableRange = getEditableRange(model);
        const pos = e.position;

        const beforeEditable =
          pos.lineNumber < editableRange.startLineNumber ||
          (pos.lineNumber === editableRange.startLineNumber &&
            pos.column < editableRange.startColumn);

        const afterEditable =
          pos.lineNumber > editableRange.endLineNumber ||
          (pos.lineNumber === editableRange.endLineNumber && pos.column > editableRange.endColumn);

        if (beforeEditable) {
          editor.setPosition({
            lineNumber: editableRange.startLineNumber,
            column: editableRange.startColumn,
          });
        } else if (afterEditable) {
          editor.setPosition({
            lineNumber: editableRange.endLineNumber,
            column: editableRange.endColumn,
          });
        }
      });

      // Intercept edits to prevent modification of prefix/suffix
      // We use a command to override the type handler
      editor.onDidChangeModelContent(() => {
        if (isInternalUpdate.current) return;

        const currentText = model.getValue();
        const fullDoc = buildFullDocument(value);

        // Verify prefix and suffix are intact
        if (!currentText.startsWith(PREFIX) || !currentText.endsWith(SUFFIX)) {
          // Restore the document — the edit broke the template
          isInternalUpdate.current = true;
          model.setValue(fullDoc);
          isInternalUpdate.current = false;
          return;
        }

        // Extract and emit the body
        const body = extractBody(currentText);
        onChange?.(body);
      });

      // Set cursor to start of editable area
      const editableRange = getEditableRange(model);
      editor.setPosition({
        lineNumber: editableRange.startLineNumber,
        column: editableRange.startColumn,
      });
      editor.focus();
    },
    [inputSchema, outputSchema, value, onChange, applyDecorations, getEditableRange],
  );
  /* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */

  const fullDocument = buildFullDocument(value);

  return (
    <div className={cn('border-input w-full overflow-hidden rounded-md border', className)}>
      <style>{`
        .workflow-readonly-decoration {
          opacity: 0.5;
          font-style: italic;
        }
      `}</style>
      <Editor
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
        theme={theme}
        width={width}
        onMount={handleEditorDidMount}
      />
    </div>
  );
};
