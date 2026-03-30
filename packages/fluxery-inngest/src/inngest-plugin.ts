import { defineHttpPlugin } from '@fluxery/core';
import { serve } from 'inngest/next';

import type { Inngest, InngestFunction } from 'inngest';

/**
 * Exposes an Inngest serve endpoint through Fluxery's HTTP plugin system.
 *
 * The plugin always mounts at `/inngest` and forwards `GET`, `PUT`, and `POST`
 * requests to the handlers returned by `inngest/next`.
 *
 * @param inngest - The Inngest client that owns the registered functions.
 * @param functions - Inngest functions to serve from the mounted route.
 * @returns A Fluxery HTTP plugin that can be composed into the host API handler.
 */
export const inngestPlugin = (inngest: Inngest.Like, functions: InngestFunction.Like[]) =>
  defineHttpPlugin({
    path: '/inngest',
    handler: {
      // @ts-ignore - the types are a bit off for this, but it works fine in practice
      GET: serve({
        client: inngest,
        functions: functions,
      }).GET,
      // @ts-ignore - the types are a bit off for this, but it works fine in practice
      PUT: serve({
        client: inngest,
        functions: functions,
      }).PUT,
      // @ts-ignore - the types are a bit off for this, but it works fine in practice
      POST: serve({
        client: inngest,
        functions: functions,
      }).POST,
    },
  });
