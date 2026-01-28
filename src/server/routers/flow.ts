import { eq } from 'drizzle-orm';

import { flows } from '@/db/schema';
import { createFlowSchema } from '@/types';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRouter = createTRPCRouter({
  createFlow: protectedProcedure.input(createFlowSchema).mutation(async ({ ctx, input }) => {
    const flow = await ctx.db
      .insert(flows)
      .values({
        title: input.name,
        userId: ctx.user.id,
      })
      .returning({ id: flows.id });
    return flow[0];
  }),
  listFlows: protectedProcedure.query(({ ctx }) => {
    return ctx.db.select().from(flows).where(eq(flows.userId, ctx.user.id));
  }),
});
