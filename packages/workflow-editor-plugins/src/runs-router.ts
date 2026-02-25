import { defineTRPCPlugin, type Hooks, type WorkflowId } from '@hardik-jain/workflow-editor-core';
import {
  getNodeOutputFromRunData,
  getRunData,
  getRuns,
  getTraceResult,
} from '@hardik-jain/workflow-editor-inngest-backend';
import { GraphQLClient } from 'graphql-request';
import { z } from 'zod';

let inngestGraphQLClientSingleton: GraphQLClient | undefined;

const getInngestGraphQLClient = (inngestBaseUrl: string) => {
  inngestGraphQLClientSingleton ??= new GraphQLClient(`${inngestBaseUrl}/v0/gql`);
  return inngestGraphQLClientSingleton;
};

export const runsPlugin = ({ inngestBaseUrl }: { inngestBaseUrl: string }, hooks?: Hooks) =>
  defineTRPCPlugin({
    name: 'runs',
    hooks: hooks,
    handlers: ({ router, procedure }) => {
      return router({
        getRuns: procedure
          .input(
            z.object({
              startTime: z.date(),
              workflowId: z.string(),
            }),
          )
          .query(({ input }) => {
            return getRuns(
              getInngestGraphQLClient(inngestBaseUrl),
              input.startTime,
              input.workflowId as WorkflowId,
            );
          }),
        getRunDetails: procedure
          .input(
            z.object({
              runId: z.string(),
            }),
          )
          .query(async ({ input }) => {
            const run = await getRunData(getInngestGraphQLClient(inngestBaseUrl), input.runId);
            if (run === undefined || run === null) {
              throw new Error(`Run ${input.runId} not found`);
            }
            return run;
          }),
        getNodeRunDetails: procedure
          .input(
            z.object({
              runId: z.string(),
              nodeId: z.string(),
            }),
          )
          .query(async ({ input }) => {
            const runData = await getRunData(getInngestGraphQLClient(inngestBaseUrl), input.runId);
            return getNodeOutputFromRunData(
              getInngestGraphQLClient(inngestBaseUrl),
              runData,
              input.nodeId,
            );
          }),
        getTraceResult: procedure
          .input(
            z.object({
              outputId: z.string(),
            }),
          )
          .query(async ({ input }) => {
            const traceResult = await getTraceResult(
              getInngestGraphQLClient(inngestBaseUrl),
              input.outputId,
            );
            const data = (traceResult.data ?? '{}') as string;
            return data.length > 0 ? data : '{}';
          }),
      });
    },
  });

export type RunsPlugin = ReturnType<typeof runsPlugin>;
