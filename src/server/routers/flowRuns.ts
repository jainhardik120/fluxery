import { z } from 'zod';

import { env } from '@/lib/env';
import {
  GetRunDocument,
  GetRunsDocument,
  GetTraceResultDocument,
  RunsV2OrderByField,
  type GetRunQuery,
  type GetRunQueryVariables,
  type GetRunsQuery,
  type GetRunsQueryVariables,
  type GetTraceResultQuery,
  type GetTraceResultQueryVariables,
} from '@/lib/graphql/graphql';
import { inngestGraphQLClient } from '@/lib/graphql-client';
import logger from '@/lib/logger';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRunRouter = createTRPCRouter({
  getRuns: protectedProcedure
    .input(
      z.object({
        startTime: z.date(),
        workflowId: z.string(),
      }),
    )
    .query(async ({ input }) => {
      logger.info(
        `Fetching runs for workflow ID: ${input.workflowId} since ${input.startTime.toISOString()}, ${env.INNGEST_BASE_URL}`,
      );
      const variables: GetRunsQueryVariables = {
        appIDs: null,
        startTime: input.startTime.toISOString(),
        status: null,
        timeField: RunsV2OrderByField.QueuedAt,
        functionRunCursor: null,
        celQuery: `event.data.workflowId == "${input.workflowId}"`,
        preview: false,
      };

      const result = await inngestGraphQLClient.request<GetRunsQuery, GetRunsQueryVariables>(
        GetRunsDocument,
        variables,
      );

      return result.runs;
    }),
  getRun: protectedProcedure
    .input(
      z.object({
        runID: z.string(),
      }),
    )
    .query(async ({ input }) => {
      const variables: GetRunQueryVariables = {
        runID: input.runID,
        preview: true,
      };

      const result = await inngestGraphQLClient.request<GetRunQuery, GetRunQueryVariables>(
        GetRunDocument,
        variables,
      );

      return result.run;
    }),

  getTraceResult: protectedProcedure
    .input(
      z.object({
        traceID: z.string(),
      }),
    )
    .query(async ({ input }) => {
      const variables: GetTraceResultQueryVariables = {
        traceID: input.traceID,
      };

      const result = await inngestGraphQLClient.request<
        GetTraceResultQuery,
        GetTraceResultQueryVariables
      >(GetTraceResultDocument, variables);

      return result.runTraceSpanOutputByID;
    }),
});
