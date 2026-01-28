import { createTRPCRouter } from '@/server/trpc';

import { filesRouter } from './files';
import { flowRouter } from './flow';

import type { inferRouterOutputs, inferRouterInputs } from '@trpc/server';

export const appRouter = createTRPCRouter({
  files: filesRouter,
  flow: flowRouter,
});

export type AppRouter = typeof appRouter;
export type RouterInput = inferRouterInputs<AppRouter>;
export type RouterOutput = inferRouterOutputs<AppRouter>;
