import { createAPI, type WorkflowId } from '@fluxery/core';
import { inngestPlugin } from '@fluxery/inngest';
import { aiPlugin } from '@fluxery/plugins/ai';
import { runsPlugin } from '@fluxery/plugins/runs';
import { cronTriggerPlugin, manualTriggerPlugin } from '@fluxery/plugins/triggers';
import { TRPCError } from '@trpc/server';
import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { flows } from '@/db/schema';
import { auth } from '@/lib/auth';
import { env } from '@/lib/env';
import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';
import { inngest, triggerWorkflow, workflowAutomation } from '@/workflow/execution/client';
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

const WORKFLOW_NOT_FOUND = 'Workflow not found';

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
    manualTriggerPlugin({
      triggerCallback: triggerWorkflow,
      preCheck: async ({ workflowId }) => {
        const foundWorkflow = await db
          .select()
          .from(flows)
          .where(eq(flows.id, workflowId))
          .limit(1);

        const workflow = foundWorkflow[0];
        if (workflow === undefined) {
          throw new Error(WORKFLOW_NOT_FOUND);
        }
        return {};
      },
    }),
    cronTriggerPlugin({
      triggerCallback: triggerWorkflow,
      preCheck: async ({ cronTriggerId: _cronTriggerId }) => {
        // fetch from db based on triggerId, and return actual nodeId and workflowId, also check if workflow exists
        // for now just return dummy data
        return {
          nodeId: 'dummy-node-id',
          workflowId: 'dummy-workflow-id' as WorkflowId,
        };
      },
    }),
  ],
  createContext: ({ req, resHeaders }) => ({
    headers: req.headers,
    setHeader: (key, value) => setCookieHeader(key, value, resHeaders),
  }),
});

const handler = withRequestContext(rawHandler);

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
