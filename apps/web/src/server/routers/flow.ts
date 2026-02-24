import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { validateWorkflow, type WorkflowData } from '@hardik-jain/workflow-editor-core';
import {
  extractFlowTriggersFromWorkflow,
  formatTriggerExtractionErrors,
} from '@hardik-jain/workflow-editor-inngest-backend/triggers';
import { TRPCError } from '@trpc/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { flows } from '@/db/schema';
import { config } from '@/lib/aws-config';
import { env } from '@/lib/env';
import { createFlowSchema } from '@/types';
import { getWorkflowData } from '@/workflow/execution/helpers';
import { nodeHandlers } from '@/workflow/nodes/node-handlers';
import { nodeSchemas } from '@/workflow/nodes/node-schemas';
import { syncFlowTriggersForWorkflow } from '@/workflow/triggers/sync';

import { createTRPCRouter, protectedProcedure } from '../trpc';

const s3Client = new S3Client(config);

const workflowDataInputSchema = z.object({
  edges: z.array(z.object({}).passthrough()),
  nodes: z.array(
    z
      .object({
        data: z
          .object({
            configuration: z.record(z.string(), z.unknown()).nullish(),
          })
          .passthrough()
          .optional(),
        id: z.string().min(1),
        type: z.string().optional(),
      })
      .passthrough(),
  ),
});

const putWorkflowDataToS3 = async (
  userId: string,
  workflowId: string,
  workflowData: WorkflowData,
): Promise<void> => {
  const s3Key = `workflows/${userId}/${workflowId}.json`;
  const command = new PutObjectCommand({
    Body: JSON.stringify(workflowData),
    Bucket: env.AWS_BUCKET_NAME,
    ContentType: 'application/json',
    Key: s3Key,
  });

  await s3Client.send(command);
};

export const flowRouter = createTRPCRouter({
  createFlow: protectedProcedure.input(createFlowSchema).mutation(async ({ ctx, input }) => {
    const flow = await ctx.db
      .insert(flows)
      .values({
        title: input.name,
        userId: ctx.user.id,
      })
      .returning({ id: flows.id });
    return flow[0];
  }),
  listFlows: protectedProcedure.query(({ ctx }) => {
    return ctx.db.query.flows.findMany({
      where: {
        userId: ctx.user.id,
      },
    });
  }),
  getFlowData: protectedProcedure.input(z.string().brand('workflowId')).query(({ ctx, input }) => {
    return getWorkflowData(input, ctx.db);
  }),
  saveFlow: protectedProcedure
    .input(
      z.object({
        workflowData: workflowDataInputSchema,
        workflowId: z.string().brand('workflowId'),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existingWorkflowArr = await ctx.db
        .select({
          id: flows.id,
        })
        .from(flows)
        .where(and(eq(flows.id, input.workflowId), eq(flows.userId, ctx.user.id)))
        .limit(1);

      if (existingWorkflowArr.length === 0) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Workflow not found',
        });
      }

      const workflowData = input.workflowData as WorkflowData;
      const validationResult = validateWorkflow(
        workflowData.nodes,
        workflowData.edges,
        nodeSchemas,
        undefined,
        nodeHandlers,
      );

      if (!validationResult.valid) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Workflow validation failed: ${validationResult.errors.join(', ')}`,
        });
      }

      const extractedTriggers = extractFlowTriggersFromWorkflow(input.workflowId, workflowData);
      if (extractedTriggers.errors.length > 0) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: formatTriggerExtractionErrors(extractedTriggers.errors),
        });
      }

      await putWorkflowDataToS3(ctx.user.id, input.workflowId, workflowData);
      await syncFlowTriggersForWorkflow(ctx.db, input.workflowId, extractedTriggers.triggers);
      await ctx.db
        .update(flows)
        .set({ updatedAt: new Date() })
        .where(and(eq(flows.id, input.workflowId), eq(flows.userId, ctx.user.id)));

      return {
        triggerCount: extractedTriggers.triggers.length,
      };
    }),
  getUploadUrl: protectedProcedure
    .input(
      z.object({
        workflowId: z.string().brand('workflowId'),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existingWorkflowArr = await ctx.db
        .update(flows)
        .set({ updatedAt: new Date() })
        .where(and(eq(flows.id, input.workflowId), eq(flows.userId, ctx.user.id)))
        .returning({ id: flows.id });
      if (existingWorkflowArr.length === 0) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Workflow not found',
        });
      }
      const s3Key = `workflows/${ctx.user.id}/${input.workflowId}.json`;
      const command = new PutObjectCommand({
        Bucket: env.AWS_BUCKET_NAME,
        Key: s3Key,
        ContentType: 'application/json',
      });
      const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
      return {
        uploadUrl,
        s3Key,
      };
    }),
});
