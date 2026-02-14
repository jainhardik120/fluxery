import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { TRPCError } from '@trpc/server';
import { TypeScriptExecutor, type JSONSchema } from '@workflow-editor';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { flows } from '@/db/schema';
import { config } from '@/lib/aws-config';
import { env } from '@/lib/env';
import { createFlowSchema } from '@/types';
import { getWorkflowData } from '@/workflow/execution/helpers';

import { createTRPCRouter, protectedProcedure } from '../trpc';

const s3Client = new S3Client(config);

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
    return ctx.db.select().from(flows).where(eq(flows.userId, ctx.user.id));
  }),
  getFlowData: protectedProcedure.input(z.string()).query(({ ctx, input }) => {
    return getWorkflowData(input, ctx.db);
  }),
  getUploadUrl: protectedProcedure
    .input(
      z.object({
        workflowId: z.uuid(),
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
  executeCode: protectedProcedure
    .input(
      z.object({
        code: z.string(),
        inputSchema: z.unknown(),
        outputSchema: z.unknown(),
      }),
    )
    .mutation(({ input }) => {
      const { code, inputSchema, outputSchema } = input;
      const executor = new TypeScriptExecutor();
      return executor.execute(
        code,
        { value: 2, label: 'Hello World' },
        inputSchema as JSONSchema,
        outputSchema as JSONSchema,
      );
    }),
});
