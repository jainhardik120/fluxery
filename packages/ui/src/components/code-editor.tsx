import { Editor, type EditorProps } from '@monaco-editor/react';
import { cn } from '@workspace/ui/lib/utils';

export interface CodeEditorProps extends Omit<EditorProps, 'theme'> {
  /**
   * Custom className for the editor container
   */
  className?: string;
  /**
   * The programming language for syntax highlighting
   * @default 'typescript'
   */
  language?: string;
  /**
   * The current value of the editor
   */
  value?: string;
  /**
   * Default value to display when the editor first loads
   */
  defaultValue?: string;
  /**
   * Callback fired when the editor value changes
   */
  onChange?: (value: string | undefined) => void;
  /**
   * Whether the editor is read-only
   * @default false
   */
  readOnly?: boolean;
  /**
   * Height of the editor
   * @default '400px'
   */
  height?: string | number;
  /**
   * Width of the editor
   * @default '100%'
   */
  width?: string | number;
  /**
   * Editor theme ('vs-dark' | 'light' | 'vs')
   * @default 'vs-dark'
   */
  theme?: 'vs-dark' | 'light' | 'vs';
}

/**
 * A minimal Monaco code editor component
 *
 * @example
 * ```tsx
 * <CodeEditor
 *   language="typescript"
 *   value={code}
 *   onChange={(value) => setCode(value)}
 *   height="300px"
 * />
 * ```
 */
export const CodeEditor = ({
  className,
  language = 'typescript',
  value,
  defaultValue,
  onChange,
  readOnly = false,
  height = '400px',
  width = '100%',
  theme = 'vs-dark',
  ...props
}: CodeEditorProps) => {
  return (
    <div className={cn('border-input overflow-hidden rounded-none border', className)}>
      <Editor
        defaultValue={defaultValue}
        height={height}
        language={language}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 12,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
          ...props.options,
        }}
        theme={theme}
        value={value}
        width={width}
        onChange={onChange}
        {...props}
      />
    </div>
  );
};
