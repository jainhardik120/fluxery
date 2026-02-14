import { TypeScriptExecutor } from '@workflow-editor';
import { z } from 'zod';

import logger from '@/lib/logger';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const functionExecutorRouter = createTRPCRouter({
  execute: protectedProcedure
    .meta({ openapi: { method: 'POST', path: '/execute' } })
    .input(
      z.object({
        value: z.number(),
      }),
    )
    .output(z.object({ result: z.number().optional() }))
    .mutation(async ({ input }) => {
      const SMALL_MEMORY_LIMIT_BYTES = 8 * 1024 * 1024;
      const executor = new TypeScriptExecutor({ memoryLimitBytes: SMALL_MEMORY_LIMIT_BYTES });

      const code = `(input) => {
        const arr = [];
        // Try to allocate a lot of memory
        for (let i = 0; i < input.value; i++) {
          arr.push({ data: new Array(1000).fill(i) });
        }
        return { result: arr.length };
      }`;
      const inputSchema = z.object({ value: z.number() });
      const outputSchema = z.object({ result: z.number() });

      const result = await executor.executeWithZod(code, input, inputSchema, outputSchema);
      logger.info('Execution result:', result);
      return { result: result.data?.result };
    }),
});
