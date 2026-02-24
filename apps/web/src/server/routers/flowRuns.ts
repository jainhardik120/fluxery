import {
  getFunctionRunFromEvent,
  getNodeOutputFromRunData,
  getRunData,
  getRuns,
  getTraceResult,
} from '@hardik-jain/workflow-editor-inngest-backend';
import { z } from 'zod';

import { inngestGraphQLClient } from '@/lib/graphql-client';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRunRouter = createTRPCRouter({
  getRuns: protectedProcedure
    .input(
      z.object({
        startTime: z.date(),
        workflowId: z.string().brand('workflowId'),
      }),
    )
    .query(({ input }) => {
      return getRuns(inngestGraphQLClient, input.startTime, input.workflowId);
    }),
  getRun: protectedProcedure
    .input(
      z.object({
        runId: z.string(),
      }),
    )
    .query(({ input }) => {
      return getRunData(inngestGraphQLClient, input.runId);
    }),
  getNodeRunDetails: protectedProcedure
    .input(
      z.object({
        runId: z.string(),
        nodeId: z.string(),
      }),
    )
    .query(async ({ input }) => {
      const runData = await getRunData(inngestGraphQLClient, input.runId);
      return getNodeOutputFromRunData(inngestGraphQLClient, runData, input.nodeId);
    }),
  getRunIdFromEvent: protectedProcedure
    .input(
      z.object({
        eventId: z.string(),
      }),
    )
    .query(({ input }) => {
      return getFunctionRunFromEvent(inngestGraphQLClient, input.eventId);
    }),
  getTraceResult: protectedProcedure
    .input(
      z.object({
        outputId: z.string(),
      }),
    )
    .query(async ({ input }) => {
      const executionOutput = await getTraceResult(inngestGraphQLClient, input.outputId);
      return ((executionOutput.data ?? '{}') as string).length > 0
        ? ((executionOutput.data ?? '{}') as string)
        : '{}';
    }),
});
