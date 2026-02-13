// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CodeEditor } from '@workspace/ui/components/code-editor';

describe('CodeEditor', () => {
  it('should render the code editor component', () => {
    const { container } = render(<CodeEditor value="const x = 1;" />);
    expect(container).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('border-input');
    expect(container.firstChild).toHaveClass('overflow-hidden');
    expect(container.firstChild).toHaveClass('rounded-none');
    expect(container.firstChild).toHaveClass('border');
  });

  it('should apply custom className to container', () => {
    const { container } = render(<CodeEditor className="my-custom-class" value="const x = 1;" />);
    const editorContainer = container.querySelector('.my-custom-class');
    expect(editorContainer).toBeInTheDocument();
    expect(editorContainer).toHaveClass('border-input');
  });

  it('should have proper default props', () => {
    const { container } = render(<CodeEditor value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with custom language', () => {
    const { container } = render(<CodeEditor language="javascript" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with custom theme', () => {
    const { container } = render(<CodeEditor theme="light" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with custom height', () => {
    const { container } = render(<CodeEditor height="600px" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with numeric height', () => {
    const { container } = render(<CodeEditor height={500} value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with custom width', () => {
    const { container } = render(<CodeEditor width="800px" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with value', () => {
    const testValue = 'const greeting = "Hello, World!";';
    const { container } = render(<CodeEditor value={testValue} />);
    expect(container).toBeInTheDocument();
  });

  it('should render with defaultValue', () => {
    const defaultValue = 'const x = 42;';
    const { container } = render(<CodeEditor defaultValue={defaultValue} />);
    expect(container).toBeInTheDocument();
  });

  it('should render in readOnly mode', () => {
    const { container } = render(<CodeEditor value="const x = 1;" readOnly />);
    expect(container).toBeInTheDocument();
  });

  it('should render with TypeScript language', () => {
    const { container } = render(<CodeEditor language="typescript" value="type Foo = string;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with JavaScript language', () => {
    const { container } = render(<CodeEditor language="javascript" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with Python language', () => {
    const { container } = render(<CodeEditor language="python" value="def hello():\n    pass" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with JSON language', () => {
    const { container } = render(<CodeEditor language="json" value='{"key": "value"}' />);
    expect(container).toBeInTheDocument();
  });

  it('should render with HTML language', () => {
    const { container } = render(<CodeEditor language="html" value="<div>Hello</div>" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with CSS language', () => {
    const { container } = render(<CodeEditor language="css" value=".class { color: red; }" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with vs-dark theme', () => {
    const { container } = render(<CodeEditor theme="vs-dark" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with light theme', () => {
    const { container } = render(<CodeEditor theme="light" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with vs theme', () => {
    const { container } = render(<CodeEditor theme="vs" value="const x = 1;" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with empty value', () => {
    const { container } = render(<CodeEditor value="" />);
    expect(container).toBeInTheDocument();
  });

  it('should render with multiline code', () => {
    const multilineCode = `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}`;
    const { container } = render(<CodeEditor value={multilineCode} />);
    expect(container).toBeInTheDocument();
  });

  it('should render with special characters in code', () => {
    const specialChars = 'const str = "Hello\\nWorld\\t!";';
    const { container } = render(<CodeEditor value={specialChars} />);
    expect(container).toBeInTheDocument();
  });

  it('should render with unicode characters', () => {
    const unicode = 'const greeting = "👋 Hello 世界";';
    const { container } = render(<CodeEditor value={unicode} />);
    expect(container).toBeInTheDocument();
  });

  it('should render with onChange handler', () => {
    const onChange = () => {
      // Handler function
    };
    const { container } = render(<CodeEditor value="const x = 1;" onChange={onChange} />);
    expect(container).toBeInTheDocument();
  });

  it('should merge custom className with default classes', () => {
    const { container } = render(<CodeEditor className="my-editor" value="const x = 1;" />);
    const editorContainer = container.querySelector('.my-editor');
    expect(editorContainer).toBeInTheDocument();
    expect(editorContainer).toHaveClass('border-input');
    expect(editorContainer).toHaveClass('overflow-hidden');
    expect(editorContainer).toHaveClass('rounded-none');
    expect(editorContainer).toHaveClass('border');
  });
});
