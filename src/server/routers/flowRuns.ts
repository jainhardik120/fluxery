import { z } from 'zod';

import {
  FunctionRunStatus,
  GetRunDocument,
  GetRunsDocument,
  RunsV2OrderByField,
  type GetRunQuery,
  type GetRunQueryVariables,
  type GetRunsQuery,
  type GetRunsQueryVariables,
} from '@/lib/graphql/graphql';
import { inngestGraphQLClient } from '@/lib/graphql-client';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRunRouter = createTRPCRouter({
  getRuns: protectedProcedure
    .input(
      z.object({
        appIDs: z.array(z.string()).optional(),
        startTime: z.string(),
        status: z.array(z.enum(FunctionRunStatus)).optional(),
        timeField: z.enum(RunsV2OrderByField),
        functionRunCursor: z.string().optional().nullable(),
        celQuery: z.string().optional().nullable(),
        preview: z.boolean().optional().default(false),
      }),
    )
    .query(async ({ input }) => {
      const variables: GetRunsQueryVariables = {
        appIDs: input.appIDs ?? null,
        startTime: input.startTime,
        status: input.status ?? null,
        timeField: input.timeField,
        functionRunCursor: input.functionRunCursor ?? null,
        celQuery: input.celQuery ?? null,
        preview: input.preview,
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
        preview: z.boolean().optional(),
      }),
    )
    .query(async ({ input }) => {
      const variables: GetRunQueryVariables = {
        runID: input.runID,
        preview: input.preview ?? null,
      };

      const result = await inngestGraphQLClient.request<GetRunQuery, GetRunQueryVariables>(
        GetRunDocument,
        variables,
      );

      return result.run;
    }),
});
