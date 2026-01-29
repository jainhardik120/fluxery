import { tracked } from '@trpc/server';
import { z } from 'zod';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRunRouter = createTRPCRouter({
  createFlow: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        lastEventId: z.string().optional(),
      }),
    )
    .subscription(async function* (opts) {
      let index = parseInt(opts.input.lastEventId ?? '0', 10);
      while (opts.signal?.aborted !== true) {
        const idx = index++;
        if (idx > 1000) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
        yield tracked(idx.toString(), `event-${idx}`);
      }
    }),
});
