import { randomBytes, randomUUID } from 'node:crypto';

import { createAPI } from '@fluxery/core';
import { inngestPlugin } from '@fluxery/inngest';
import { aiPlugin } from '@fluxery/plugins/ai';
import { runsPlugin } from '@fluxery/plugins/runs';
import {
  cronTriggerPlugin,
  eventTriggerPlugin,
  httpTriggerPlugin,
  manualTriggerPlugin,
} from '@fluxery/plugins/triggers';
import { TRPCError } from '@trpc/server';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { flowExtraData, flows, type WorkflowId } from '@/db/schema';
import { auth } from '@/lib/auth';
import { env } from '@/lib/env';
import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';
import { inngest, triggerWorkflow, workflowAutomation } from '@/workflow/execution/client';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';

const SET_COOKIE_HEADER = 'set-cookie';
const TRIGGER_MANUAL = 'trigger-manual';
const TRIGGER_CRON = 'trigger-cron';
const TRIGGER_EVENT = 'trigger-event';
const TRIGGER_HTTP_TOKEN = 'trigger-http-token';
const CRON_TRIGGER_ID_FIELD = 'cron-trigger-id';

type FlowExtraDataRow = {
  data: Record<string, unknown> | null;
  id: string;
};

type FlowExtraDataRowWithNodeId = FlowExtraDataRow & {
  nodeId: string;
};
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

const getFlowExtraDataRows = async ({
  workflowId,
  nodeId,
  type,
}: {
  workflowId: WorkflowId;
  nodeId: string;
  type: string;
}): Promise<FlowExtraDataRow[]> => {
  return db
    .select({ data: flowExtraData.data, id: flowExtraData.id })
    .from(flowExtraData)
    .where(
      and(
        eq(flowExtraData.flowId, workflowId),
        eq(flowExtraData.nodeId, nodeId),
        eq(sql`${flowExtraData.data}->>'type'`, type),
      ),
    );
};

const getWorkflowExtraDataRowsByType = async ({
  workflowId,
  type,
}: {
  workflowId: WorkflowId;
  type: string;
}): Promise<FlowExtraDataRowWithNodeId[]> => {
  return db
    .select({
      data: flowExtraData.data,
      id: flowExtraData.id,
      nodeId: flowExtraData.nodeId,
    })
    .from(flowExtraData)
    .where(
      and(eq(flowExtraData.flowId, workflowId), eq(sql`${flowExtraData.data}->>'type'`, type)),
    );
};

const deleteFlowExtraDataRows = async (ids: string[]): Promise<number> => {
  if (ids.length === 0) {
    return 0;
  }

  const rows = await db
    .delete(flowExtraData)
    .where(inArray(flowExtraData.id, ids))
    .returning({ id: flowExtraData.id });
  return rows.length;
};

const deleteNodeExtraData = async ({
  workflowId,
  nodeId,
  type,
}: {
  workflowId: WorkflowId;
  nodeId: string;
  type: string;
}): Promise<number> => {
  const rows = await getFlowExtraDataRows({ workflowId, nodeId, type });
  return deleteFlowExtraDataRows(rows.map((row) => row.id));
};

const getStringDataValue = (
  data: Record<string, unknown> | null,
  key: string,
): string | undefined => {
  const value = data?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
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
    manualTriggerPlugin<{ workflowId: WorkflowId }>({
      contextSchema: z.object({
        workflowId: z.string().brand('workflowId'),
      }),
      listTriggers: async ({ context }) => {
        const triggerRows = await getWorkflowExtraDataRowsByType({
          workflowId: context.workflowId,
          type: TRIGGER_MANUAL,
        });
        return triggerRows.map((row) => {
          const data = row.data as {
            payloadSchema?: Record<string, unknown> | boolean | null;
          } | null;
          return {
            nodeId: row.nodeId,
            payloadSchema:
              (data?.payloadSchema as Record<string, unknown> | boolean | null) ?? null,
          };
        });
      },
      saveTrigger: async ({ nodeId, extras, payloadSchema }) => {
        const existingRows = await getFlowExtraDataRows({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_MANUAL,
        });
        const existingRow = existingRows[0];
        const data = {
          type: TRIGGER_MANUAL,
          payloadSchema,
        };

        if (existingRow === undefined) {
          await db.insert(flowExtraData).values({
            flowId: extras.workflowId,
            nodeId,
            data,
          });
        } else {
          await db.update(flowExtraData).set({ data }).where(eq(flowExtraData.id, existingRow.id));
        }

        await deleteFlowExtraDataRows(existingRows.slice(1).map((row) => row.id));
      },
      deleteTrigger: async ({ nodeId, extras }) => {
        await deleteNodeExtraData({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_MANUAL,
        });
      },
      triggerCallback: triggerWorkflow,
      preCheck: async ({ context, nodeId }) => {
        const foundWorkflow = await db
          .select()
          .from(flows)
          .where(eq(flows.id, context.workflowId))
          .limit(1);
        const workflow = foundWorkflow[0];
        if (workflow === undefined) {
          throw new Error(WORKFLOW_NOT_FOUND);
        }

        if (nodeId !== undefined) {
          const foundTriggerRows = await getFlowExtraDataRows({
            workflowId: context.workflowId,
            nodeId,
            type: TRIGGER_MANUAL,
          });
          if (foundTriggerRows.length === 0) {
            throw new Error('Manual trigger not found');
          }
        }

        return {};
      },
    }),
    cronTriggerPlugin<{ workflowId: WorkflowId }>({
      saveTrigger: async ({ nodeId, extras, cronExpression }) => {
        const normalizedCronExpression = cronExpression.trim();
        if (normalizedCronExpression.length === 0) {
          await deleteNodeExtraData({
            workflowId: extras.workflowId,
            nodeId,
            type: TRIGGER_CRON,
          });
          return;
        }

        const existingRows = await getFlowExtraDataRows({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_CRON,
        });
        const existingRow = existingRows[0];
        const cronTriggerId =
          getStringDataValue(existingRow?.data ?? null, CRON_TRIGGER_ID_FIELD) ?? randomUUID();
        const data = {
          type: TRIGGER_CRON,
          [CRON_TRIGGER_ID_FIELD]: cronTriggerId,
          cronExpression: normalizedCronExpression,
        };

        if (existingRow === undefined) {
          await db.insert(flowExtraData).values({
            flowId: extras.workflowId,
            nodeId,
            data,
          });
        } else {
          await db.update(flowExtraData).set({ data }).where(eq(flowExtraData.id, existingRow.id));
        }

        await deleteFlowExtraDataRows(existingRows.slice(1).map((row) => row.id));
      },
      deleteTrigger: async ({ nodeId, extras }) => {
        await deleteNodeExtraData({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_CRON,
        });
      },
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
              eq(sql`${flowExtraData.data}->>'type'`, TRIGGER_CRON),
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
    eventTriggerPlugin<{ workflowId: WorkflowId }>({
      saveTrigger: async ({ nodeId, extras, eventName }) => {
        const normalizedEventName = eventName.trim();
        if (normalizedEventName.length === 0) {
          await deleteNodeExtraData({
            workflowId: extras.workflowId,
            nodeId,
            type: TRIGGER_EVENT,
          });
          return;
        }

        const existingRows = await getFlowExtraDataRows({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_EVENT,
        });
        const existingRow = existingRows[0];
        const data = {
          type: TRIGGER_EVENT,
          eventName: normalizedEventName,
        };

        if (existingRow === undefined) {
          await db.insert(flowExtraData).values({
            flowId: extras.workflowId,
            nodeId,
            data,
          });
        } else {
          await db.update(flowExtraData).set({ data }).where(eq(flowExtraData.id, existingRow.id));
        }

        await deleteFlowExtraDataRows(existingRows.slice(1).map((row) => row.id));
      },
      deleteTrigger: async ({ nodeId, extras }) => {
        await deleteNodeExtraData({
          workflowId: extras.workflowId,
          nodeId,
          type: TRIGGER_EVENT,
        });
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
