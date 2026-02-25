import { createAPI } from '@hardik-jain/workflow-editor-core';
import { inngestPlugin } from '@hardik-jain/workflow-editor-inngest-backend';
import { runsPlugin } from '@hardik-jain/workflow-editor-plugins';
import { TRPCError } from '@trpc/server';

import { auth } from '@/lib/auth';
import { env } from '@/lib/env';
import { inngest, workflowAutomation } from '@/workflow/execution/client';

type PluginContext = {
  headers: Headers;
};

const assertAuthenticated = async (headers: Headers) => {
  const session = await auth.api.getSession({ headers });
  if (session === null) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
    });
  }
};

const { handler } = createAPI({
  endpoint: '/api/plugins',
  plugins: [runsPlugin(env.INNGEST_BASE_URL), inngestPlugin(inngest, [workflowAutomation])],
  createContext: ({ req }) => ({ headers: req.headers }),
  hooks: {
    preCall: async ({ ctx, path }) => {
      if (path.startsWith('runs.')) {
        await assertAuthenticated((ctx as PluginContext).headers);
      }
    },
  },
});

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
