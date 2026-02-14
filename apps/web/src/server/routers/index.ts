import { createCallerFactory, createTRPCRouter } from '@/server/trpc';

import { filesRouter } from './files';
import { flowRouter } from './flow';
import { flowRunRouter } from './flowRuns';
import { functionExecutorRouter } from './functionExecutor';

import type { inferRouterOutputs } from '@trpc/server';

export const appRouter = createTRPCRouter({
  files: filesRouter,
  flow: flowRouter,
  flowRuns: flowRunRouter,
  functionExecutor: functionExecutorRouter,
});

export type AppRouter = typeof appRouter;
export type RouterOutput = inferRouterOutputs<AppRouter>;

export const createCaller = createCallerFactory(appRouter);
