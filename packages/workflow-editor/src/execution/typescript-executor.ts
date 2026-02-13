import { getQuickJS, shouldInterruptAfterDeadline } from 'quickjs-emscripten';
import { z } from 'zod';
import { convertJsonSchemaToZod } from 'zod-from-json-schema';

const DEFAULT_MEMORY_LIMIT_MB = 128;
const BYTES_PER_KB = 1024;
const KB_PER_MB = 1024;
const MB_TO_BYTES = BYTES_PER_KB * KB_PER_MB;
const DEFAULT_TIMEOUT_MS = 5000;

/**
 * JSON Schema type
 */
export type JSONSchema = Record<string, unknown> | boolean;

/**
 * Configuration options for the TypeScript executor
 */
export interface TypeScriptExecutorOptions {
  /**
   * Memory limit in bytes (default: 128MB)
   */
  memoryLimitBytes?: number;

  /**
   * Timeout in milliseconds (default: 5000ms)
   */
  timeoutMs?: number;
}

/**
 * Result of executing TypeScript code
 */
export interface ExecutionResult<T = unknown> {
  /**
   * Whether the execution was successful
   */
  success: boolean;

  /**
   * The output data from the execution (if successful)
   */
  data?: T;

  /**
   * Error message (if execution failed)
   */
  error?: string;

  /**
   * Execution time in milliseconds
   */
  executionTimeMs: number;
}

/**
 * TypeScript code executor that runs user code in an isolated environment
 * with limited memory and CPU, fully type-safe with JSON schema validation
 */
export class TypeScriptExecutor {
  private readonly memoryLimitBytes: number;
  private readonly timeoutMs: number;

  constructor(options: TypeScriptExecutorOptions = {}) {
    this.memoryLimitBytes = options.memoryLimitBytes ?? DEFAULT_MEMORY_LIMIT_MB * MB_TO_BYTES;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /**
   * Execute TypeScript code with type-safe input and output validation
   *
   * @param code - The user-provided TypeScript code to execute
   * @param input - The input data to pass to the code
   * @param inputSchema - JSON schema for validating input
   * @param outputSchema - JSON schema for validating output
   * @returns The execution result with validated output
   */
  async execute<TInput = unknown, TOutput = unknown>(
    code: string,
    input: TInput,
    inputSchema: JSONSchema,
    outputSchema: JSONSchema,
  ): Promise<ExecutionResult<TOutput>> {
    const startTime = Date.now();

    try {
      // Validate input against schema
      // Note: Type assertion needed due to type mismatch between library expectations
      // The JSONSchema type is validated at runtime by the zod-from-json-schema library
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
      const inputValidator = convertJsonSchemaToZod(inputSchema as any);
      const validatedInput = inputValidator.parse(input);

      // Get QuickJS runtime
      const QuickJS = await getQuickJS();

      // Create a VM with memory limit
      const vm = QuickJS.newContext({
        memoryLimitBytes: this.memoryLimitBytes,
      });

      try {
        // Set up timeout interrupt
        const deadline = Date.now() + this.timeoutMs;
        const interruptHandler = shouldInterruptAfterDeadline(deadline);
        vm.runtime.setInterruptHandler(interruptHandler);

        // Create a safe JSON object in the VM
        const jsonHandle = vm.newObject();
        vm.setProp(vm.global, 'JSON', jsonHandle);

        // Add JSON.parse method
        const parseHandle = vm.newFunction('parse', (strHandle) => {
          const str = vm.getString(strHandle);
          try {
            const obj: unknown = JSON.parse(str);
            return vm.unwrapResult(vm.evalCode(`(${JSON.stringify(obj)})`));
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : String(err);
            const error = new Error(`JSON.parse error: ${errorMessage}`);
            if (err instanceof Error) {
              error.cause = err;
            }
            throw error;
          }
        });
        vm.setProp(jsonHandle, 'parse', parseHandle);

        // Add JSON.stringify method
        const stringifyHandle = vm.newFunction('stringify', (objHandle) => {
          const obj: unknown = vm.dump(objHandle);
          return vm.newString(JSON.stringify(obj));
        });
        vm.setProp(jsonHandle, 'stringify', stringifyHandle);

        parseHandle.dispose();
        stringifyHandle.dispose();
        jsonHandle.dispose();

        // Pass input to the VM
        const inputHandle = vm.unwrapResult(vm.evalCode(`(${JSON.stringify(validatedInput)})`));
        vm.setProp(vm.global, 'input', inputHandle);
        inputHandle.dispose();

        // Wrap user code in an IIFE
        const wrappedCode = `
          (function() {
            'use strict';
            
            // User function
            const userFunction = ${code};
            
            // Execute with input
            const result = userFunction(input);
            
            return result;
          })()
        `;

        // Execute the code
        const resultHandle = vm.unwrapResult(vm.evalCode(wrappedCode));
        const result: unknown = vm.dump(resultHandle);
        resultHandle.dispose();

        // Dispose of the VM
        vm.dispose();

        // Validate output against schema
        // Note: Type assertion needed due to type mismatch between library expectations
        // The JSONSchema type is validated at runtime by the zod-from-json-schema library
        // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
        const outputValidator = convertJsonSchemaToZod(outputSchema as any);
        const validatedOutput = outputValidator.parse(result) as TOutput;

        const executionTimeMs = Date.now() - startTime;

        return {
          success: true,
          data: validatedOutput,
          executionTimeMs,
        };
      } catch (error) {
        // Make sure to dispose of the VM even if there's an error
        vm.dispose();
        throw error;
      }
    } catch (error) {
      const executionTimeMs = Date.now() - startTime;

      if (error instanceof z.ZodError) {
        return {
          success: false,
          error: `Validation error: ${error.message}`,
          executionTimeMs,
        };
      }

      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        success: false,
        error: errorMessage,
        executionTimeMs,
      };
    }
  }

  /**
   * Execute TypeScript code with simpler interface using Zod schemas
   *
   * @param code - The user-provided TypeScript code to execute
   * @param input - The input data to pass to the code
   * @param inputSchema - Zod schema for input validation
   * @param outputSchema - Zod schema for output validation
   * @returns The execution result with validated output
   */
  async executeWithZod<TInput extends z.ZodTypeAny, TOutput extends z.ZodTypeAny>(
    code: string,
    input: z.infer<TInput>,
    inputSchema: TInput,
    outputSchema: TOutput,
  ): Promise<ExecutionResult<z.infer<TOutput>>> {
    // Convert Zod schemas to JSON schemas
    const inputJsonSchema = z.toJSONSchema(inputSchema);
    const outputJsonSchema = z.toJSONSchema(outputSchema);

    return this.execute<z.infer<TInput>, z.infer<TOutput>>(
      code,
      input,
      inputJsonSchema,
      outputJsonSchema,
    );
  }
}
