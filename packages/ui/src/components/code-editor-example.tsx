import { useState } from 'react';

import { CodeEditor } from '@workspace/ui/components/code-editor';

/**
 * Example usage of the CodeEditor component
 */
export const CodeEditorExample = () => {
  const [code, setCode] = useState(`function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

// Calculate the 10th Fibonacci number
const result = fibonacci(10);
console.log(\`Fibonacci(10) = \${result}\`);
`);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Monaco Editor Example</h2>

      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Editable TypeScript Editor</h3>
        <CodeEditor
          height="300px"
          language="typescript"
          theme="vs-dark"
          value={code}
          onChange={(value) => { setCode(value ?? ''); }}
        />
      </div>

      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Read-only JSON Editor (Light Theme)</h3>
        <CodeEditor
          height="200px"
          language="json"
          readOnly
          theme="light"
          value={JSON.stringify(
            {
              name: 'Monaco Editor',
              version: '1.0.0',
              features: ['syntax highlighting', 'autocomplete', 'error detection'],
            },
            null,
            2,
          )}
        />
      </div>

      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Python Code Example</h3>
        <CodeEditor
          defaultValue={`def greet(name):
    """Greet someone by name"""
    return f"Hello, {name}!"

message = greet("World")
print(message)`}
          height="200px"
          language="python"
          theme="vs-dark"
        />
      </div>
    </div>
  );
};
