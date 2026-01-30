import { createCallerFactory, createTRPCRouter } from '@/server/trpc';

import { filesRouter } from './files';
import { flowRouter } from './flow';
import { flowRunRouter } from './flowRuns';

import type { inferRouterOutputs, inferRouterInputs } from '@trpc/server';

export const appRouter = createTRPCRouter({
  files: filesRouter,
  flow: flowRouter,
  flowRuns: flowRunRouter,
});

export type AppRouter = typeof appRouter;
export type RouterInput = inferRouterInputs<AppRouter>;
export type RouterOutput = inferRouterOutputs<AppRouter>;

export const createCaller = createCallerFactory(appRouter);
export type TrpcCaller = ReturnType<typeof createCaller>;
