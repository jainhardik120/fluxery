import { defineHTTPPlugin } from '@hardik-jain/workflow-editor-core';
import { serve } from 'inngest/next';

import type { Inngest, InngestFunction } from 'inngest';

export const inngestPlugin = (inngest: Inngest.Like, functions: InngestFunction.Like[]) =>
  defineHTTPPlugin({
    endpoint: '/inngest',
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
