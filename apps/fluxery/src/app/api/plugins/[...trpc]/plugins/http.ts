import { randomBytes } from 'node:crypto';

import { httpTriggerPlugin } from '@fluxery/plugins/triggers';
import { and, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { flowExtraData, type WorkflowId } from '@/db/schema';
import { triggerWorkflow } from '@/workflow/execution/client';

const TRIGGER_HTTP_TOKEN = 'trigger-http-token';
const HTTP_TOKEN_LENGTH = 32;

export const createHttpTriggerApiPlugin = () =>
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
          createdAt: Date;
          lastUsedAt: Date | null;
          token: string;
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
        .set({ data: updatedData })
        .where(eq(flowExtraData.id, foundToken.id));

      return {
        workflowId: foundToken.flowId,
        nodeId: foundToken.nodeId,
      };
    },
    triggerCallback: triggerWorkflow,
  });
