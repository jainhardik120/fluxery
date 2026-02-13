# Code Editor Component

A minimal Monaco Editor wrapper component for React applications.

## Features

- 🎨 **Syntax Highlighting**: Supports TypeScript, JavaScript, Python, JSON, HTML, CSS, and many more languages
- 🌗 **Multiple Themes**: Built-in support for vs-dark (default), light, and vs themes
- 📝 **Read-only Mode**: Can be configured as read-only for displaying code
- 🎯 **Type-Safe**: Full TypeScript support with proper type definitions
- ⚙️ **Customizable**: Configurable height, width, language, theme, and more
- 🧩 **Standalone**: Not connected to any other components - ready to use anywhere

## Installation

The component is part of the `@workspace/ui` package and uses `@monaco-editor/react` under the hood.

## Usage

### Basic Example

```tsx
import { CodeEditor } from '@workspace/ui/components/code-editor';

function MyComponent() {
  const [code, setCode] = useState('const hello = "world";');

  return (
    <CodeEditor
      value={code}
      onChange={(value) => setCode(value ?? '')}
      language="typescript"
    />
  );
}
```

### Read-only Editor

```tsx
<CodeEditor
  value={`function greet(name: string) {
  return \`Hello, \${name}!\`;
}`}
  language="typescript"
  readOnly
/>
```

### Custom Dimensions

```tsx
<CodeEditor
  value={code}
  onChange={setCode}
  height="600px"
  width="800px"
  language="javascript"
/>
```

### Different Languages

```tsx
// Python
<CodeEditor
  language="python"
  value="def hello():\n    print('Hello, World!')"
/>

// JSON
<CodeEditor
  language="json"
  value='{"name": "John", "age": 30}'
/>

// HTML
<CodeEditor
  language="html"
  value="<div>Hello, World!</div>"
/>
```

### Different Themes

```tsx
// Dark theme (default)
<CodeEditor theme="vs-dark" value={code} />

// Light theme
<CodeEditor theme="light" value={code} />

// VS theme
<CodeEditor theme="vs" value={code} />
```

### With Custom Styling

```tsx
<CodeEditor
  className="my-custom-editor"
  value={code}
  onChange={setCode}
/>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `value` | `string \| undefined` | - | The current value of the editor |
| `defaultValue` | `string \| undefined` | - | Default value to display when the editor first loads |
| `onChange` | `(value: string \| undefined) => void` | - | Callback fired when the editor value changes |
| `language` | `string` | `'typescript'` | The programming language for syntax highlighting |
| `theme` | `'vs-dark' \| 'light' \| 'vs'` | `'vs-dark'` | Editor theme |
| `height` | `string \| number` | `'400px'` | Height of the editor |
| `width` | `string \| number` | `'100%'` | Width of the editor |
| `readOnly` | `boolean` | `false` | Whether the editor is read-only |
| `className` | `string` | - | Custom className for the editor container |
| `options` | `EditorProps['options']` | - | Additional Monaco editor options |

## Default Configuration

The editor comes with sensible defaults:
- **Minimap**: Disabled (for cleaner UI)
- **Font Size**: 12px
- **Line Numbers**: Enabled
- **Word Wrap**: Enabled
- **Tab Size**: 2 spaces
- **Automatic Layout**: Enabled (responsive to container size changes)

## Supported Languages

Monaco Editor supports a wide range of programming languages including:
- TypeScript
- JavaScript
- Python
- Java
- C/C++/C#
- Go
- Rust
- Ruby
- PHP
- HTML
- CSS/SCSS/LESS
- JSON
- YAML
- Markdown
- SQL
- Shell
- And many more!

## Notes

- The component is fully isolated and not connected to any other parts of the application
- It uses the Monaco Editor (the same editor that powers VS Code)
- The editor loads asynchronously and shows a "Loading..." message while initializing
- All Monaco Editor options can be passed through the `options` prop

## Testing

The component includes 26 comprehensive test cases covering:
- Rendering with different props
- Different languages and themes
- Read-only mode
- Custom dimensions
- Edge cases (empty values, multiline code, special characters, unicode)
- Custom styling

Run tests with:
```bash
pnpm test code-editor
```
