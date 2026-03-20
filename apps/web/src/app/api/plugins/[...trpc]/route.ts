import { createAPI } from '@hardik-jain/workflow-editor-core';
import { inngestPlugin } from '@hardik-jain/workflow-editor-inngest-backend';
import { aiPlugin } from '@hardik-jain/workflow-editor-plugins/ai';
import { runsPlugin } from '@hardik-jain/workflow-editor-plugins/runs';
import { TRPCError } from '@trpc/server';

import { auth } from '@/lib/auth';
import { env } from '@/lib/env';
import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';
import { inngest, workflowAutomation } from '@/workflow/execution/client';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';

const SET_COOKIE_HEADER = 'set-cookie';

const assertAuthenticated = async (
  headers: Headers,
  setHeader: (key: string, value: string) => Promise<void>,
) => {
  const { response: session, headers: returnedHeaders } = await auth.api.getSession({
    headers: headers,
    returnHeaders: true,
  });
  if (returnedHeaders.get(SET_COOKIE_HEADER) !== null) {
    const setCookieValue = returnedHeaders.get(SET_COOKIE_HEADER);
    if (setCookieValue !== null) {
      await setHeader(SET_COOKIE_HEADER, setCookieValue);
    }
  }
  if (session === null) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
};

const { handler: rawHandler } = createAPI({
  endpoint: '/api/plugins',
  plugins: [
    runsPlugin(
      { inngestBaseUrl: env.INNGEST_BASE_URL },
      {
        preCall: async ({ ctx }) => {
          await assertAuthenticated(ctx.headers, ctx.setHeader);
        },
      },
    ),
    inngestPlugin(inngest, [workflowAutomation]),
    aiPlugin({
      nodeHandlers: nodeHandlers,
      nodeSchemas: nodeSchemas,
    }),
  ],
  createContext: ({ req, resHeaders }) => ({
    headers: req.headers,
    setHeader: (key, value) => setCookieHeader(key, value, resHeaders),
  }),
});

const handler = withRequestContext(rawHandler);

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
