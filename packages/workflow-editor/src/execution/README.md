# TypeScript Executor

A fully isolated TypeScript code execution environment with memory limits, timeout protection, and type-safe input/output validation.

## Features

- **Full Isolation**: Runs user code in a sandboxed QuickJS environment with no access to Node.js APIs, filesystem, or network
- **Memory Limits**: Configurable memory limits to prevent excessive memory consumption (default: 128MB)
- **Timeout Protection**: Configurable timeout to prevent infinite loops and long-running operations (default: 5000ms)
- **Type Safety**: Full TypeScript type safety with JSON Schema-based input/output validation via Zod

## Installation

The required dependencies are already included in the `@workspace/workflow-editor` package:
- `quickjs-emscripten` - Sandboxed JavaScript execution
- `zod-from-json-schema` - JSON Schema to Zod conversion
- `zod` - Runtime type validation

## Usage

### Basic Example

```typescript
import { TypeScriptExecutor } from '@workspace/workflow-editor/core/execution/typescript-executor';
import { z } from 'zod';

// Create executor with default options
const executor = new TypeScriptExecutor();

// Define your code
const code = '(input) => ({ result: input.value * 2 })';

// Define schemas
const inputSchema = z.object({ value: z.number() });
const outputSchema = z.object({ result: z.number() });

// Execute
const result = await executor.executeWithZod(
  code,
  { value: 5 },
  inputSchema,
  outputSchema
);

if (result.success) {
  console.log(result.data); // { result: 10 }
  console.log(`Execution time: ${result.executionTimeMs}ms`);
} else {
  console.error(result.error);
}
```

### Custom Configuration

```typescript
const executor = new TypeScriptExecutor({
  memoryLimitBytes: 64 * 1024 * 1024, // 64MB memory limit
  timeoutMs: 3000, // 3 second timeout
});
```

### Using JSON Schema Directly

```typescript
const result = await executor.execute(
  code,
  { value: 5 },
  {
    type: 'object',
    properties: {
      value: { type: 'number' }
    },
    required: ['value']
  },
  {
    type: 'object',
    properties: {
      result: { type: 'number' }
    },
    required: ['result']
  }
);
```

### Working with Complex Data Types

```typescript
const code = `(input) => ({
  fullName: input.firstName + ' ' + input.lastName,
  emails: input.contacts.map(c => c.email)
})`;

const inputSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  contacts: z.array(z.object({
    email: z.string()
  }))
});

const outputSchema = z.object({
  fullName: z.string(),
  emails: z.array(z.string())
});

const result = await executor.executeWithZod(
  code,
  {
    firstName: 'John',
    lastName: 'Doe',
    contacts: [
      { email: 'john@example.com' },
      { email: 'john.doe@work.com' }
    ]
  },
  inputSchema,
  outputSchema
);
```

## Security

The executor provides strong isolation:

### What User Code CAN Access:
- ✅ JavaScript built-ins: `Array`, `Object`, `Math`, `JSON`, `String`, `Number`, etc.
- ✅ Standard JavaScript operations: loops, conditionals, functions
- ✅ The `input` variable provided to the function

### What User Code CANNOT Access:
- ❌ Node.js APIs: `require`, `import`, `process`, `Buffer`, etc.
- ❌ Filesystem or network access
- ❌ Global timers: `setTimeout`, `setInterval`
- ❌ Other Node.js globals

### Resource Limits:
- Memory usage is limited (default: 128MB)
- Execution time is limited (default: 5000ms)
- Infinite loops and excessive computation are automatically terminated

## Error Handling

The executor handles various types of errors:

```typescript
// Validation errors
const result = await executor.executeWithZod(
  code,
  { value: 'not a number' }, // Invalid input
  z.object({ value: z.number() }),
  z.object({ result: z.number() })
);
// result.success === false
// result.error === "Validation error: ..."

// Runtime errors
const code = '(input) => { throw new Error("Oops"); }';
const result = await executor.executeWithZod(code, ...);
// result.success === false
// result.error === "Error: Oops"

// Timeout errors
const code = '(input) => { while(true) {} }';
const result = await executor.executeWithZod(code, ...);
// result.success === false
// result.error will contain timeout information
```

## API Reference

### `TypeScriptExecutor`

#### Constructor Options

```typescript
interface TypeScriptExecutorOptions {
  memoryLimitBytes?: number; // Default: 128MB
  timeoutMs?: number;        // Default: 5000ms
}
```

#### Methods

##### `execute<TInput, TOutput>(code, input, inputSchema, outputSchema)`

Execute code with JSON Schema validation.

- **Parameters:**
  - `code`: string - The user function code as a string
  - `input`: TInput - The input data
  - `inputSchema`: JSONSchema - JSON Schema for input validation
  - `outputSchema`: JSONSchema - JSON Schema for output validation
- **Returns:** `Promise<ExecutionResult<TOutput>>`

##### `executeWithZod<TInput, TOutput>(code, input, inputSchema, outputSchema)`

Execute code with Zod schema validation.

- **Parameters:**
  - `code`: string - The user function code as a string
  - `input`: z.infer<TInput> - The input data
  - `inputSchema`: ZodTypeAny - Zod schema for input validation
  - `outputSchema`: ZodTypeAny - Zod schema for output validation
- **Returns:** `Promise<ExecutionResult<z.infer<TOutput>>>`

#### Result Types

```typescript
interface ExecutionResult<T> {
  success: boolean;
  data?: T;               // Available if success === true
  error?: string;         // Available if success === false
  executionTimeMs: number;
}
```

## Testing

The executor includes comprehensive tests covering:
- Basic execution scenarios
- Input/output validation
- Timeout and memory limits
- Security/isolation verification
- Error handling
- Complex data types

Run tests:
```bash
pnpm test typescript-executor
```

## Best Practices

1. **Always validate input and output**: Use schemas to ensure type safety
2. **Set appropriate limits**: Configure memory and timeout based on your use case
3. **Handle errors gracefully**: Check `result.success` before accessing `result.data`
4. **Keep functions pure**: User functions should not have side effects
5. **Test thoroughly**: Test your code with various inputs including edge cases

## Limitations

- User code must be synchronous (no async/await, promises, or callbacks)
- Limited to JavaScript/TypeScript expressions and functions
- No access to external libraries or modules
- No DOM or browser APIs
