import { randomBytes } from 'node:crypto';

import { createAPI, type WorkflowId } from '@fluxery/core';
import { inngestPlugin } from '@fluxery/inngest';
import { aiPlugin } from '@fluxery/plugins/ai';
import { runsPlugin } from '@fluxery/plugins/runs';
import {
  cronTriggerPlugin,
  httpTriggerPlugin,
  manualTriggerPlugin,
} from '@fluxery/plugins/triggers';
import { TRPCError } from '@trpc/server';
import { and, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { flowExtraData, flows } from '@/db/schema';
import { auth } from '@/lib/auth';
import { env } from '@/lib/env';
import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';
import { inngest, triggerWorkflow, workflowAutomation } from '@/workflow/execution/client';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';

const SET_COOKIE_HEADER = 'set-cookie';
const TRIGGER_HTTP_TOKEN = 'trigger-http-token';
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
const HTTP_TOKEN_LENGTH = 32;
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
      preCheck: async ({ cronTriggerId }) => {
        const triggerRows = await db
          .select({
            flowId: flowExtraData.flowId,
            nodeId: flowExtraData.nodeId,
          })
          .from(flowExtraData)
          .where(
            and(
              eq(sql`${flowExtraData.data}->>'type'`, 'trigger-cron'),
              eq(sql`${flowExtraData.data}->>'cron-trigger-id'`, cronTriggerId),
            ),
          );
        const trigger = triggerRows[0];
        if (triggerRows.length === 0 || trigger === undefined) {
          throw new Error('Cron trigger not found');
        }
        return {
          nodeId: trigger.nodeId,
          workflowId: trigger.flowId,
        };
      },
    }),
    httpTriggerPlugin<{ workflowId: WorkflowId }>({
      listTokens: async ({ nodeId, extras }) => {
        const tokens = await db
          .select({ data: flowExtraData.data, id: flowExtraData.id })
          .from(flowExtraData)
          .where(
            and(
              eq(flowExtraData.flowId, extras.workflowId),
              eq(flowExtraData.nodeId, nodeId),
              eq(sql`${flowExtraData.data}->>'type'`, TRIGGER_HTTP_TOKEN),
            ),
          );
        return tokens.map((token) => {
          const data = token.data as {
            token: string;
            createdAt: Date;
            lastUsedAt: Date | null;
          };
          return {
            id: token.id,
            ...data,
          };
        });
      },
      createToken: async ({ nodeId, extras }) => {
        const token = randomBytes(HTTP_TOKEN_LENGTH).toString('hex');
        await db.insert(flowExtraData).values({
          flowId: extras.workflowId,
          nodeId,
          data: {
            type: TRIGGER_HTTP_TOKEN,
            token,
            createdAt: new Date(),
            lastUsedAt: null,
          },
        });
        return { token };
      },
      deleteToken: async ({ id }) => {
        await db.delete(flowExtraData).where(eq(flowExtraData.id, id));
      },
      deleteAllTokens: async ({ nodeId, extras }) => {
        const rows = await db
          .delete(flowExtraData)
          .where(
            and(
              eq(flowExtraData.flowId, extras.workflowId),
              eq(flowExtraData.nodeId, nodeId),
              eq(sql`${flowExtraData.data}->>'type'`, TRIGGER_HTTP_TOKEN),
            ),
          )
          .returning({ id: flowExtraData.id });
        return rows.length;
      },
      preCheck: async ({ token }) => {
        const foundTokens = await db
          .select({
            data: flowExtraData.data,
            id: flowExtraData.id,
            flowId: flowExtraData.flowId,
            nodeId: flowExtraData.nodeId,
          })
          .from(flowExtraData)
          .where(
            and(
              eq(sql`${flowExtraData.data}->>'type'`, TRIGGER_HTTP_TOKEN),
              eq(sql`${flowExtraData.data}->>'token'`, token),
            ),
          );
        const foundToken = foundTokens[0];
        if (foundTokens.length === 0 || foundToken === undefined) {
          throw new Error('Invalid token');
        }
        const updatedData = {
          ...foundToken.data,
          lastUsedAt: new Date(),
        };
        await db
          .update(flowExtraData)
          .set({
            data: updatedData,
          })
          .where(eq(flowExtraData.id, foundToken.id));
        return {
          workflowId: foundToken.flowId,
          nodeId: foundToken.nodeId,
        };
      },
      triggerCallback: triggerWorkflow,
    }),
  ],
  createContext: ({ req, resHeaders }) => ({
    headers: req.headers,
    setHeader: (key, value) => setCookieHeader(key, value, resHeaders),
  }),
});

const handler = withRequestContext(rawHandler);

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
