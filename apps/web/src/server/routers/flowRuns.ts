import { getFunctionRunFromEvent } from '@hardik-jain/workflow-editor-inngest-backend';
import { z } from 'zod';

import { inngestGraphQLClient } from '@/lib/graphql-client';

import { createTRPCRouter, protectedProcedure } from '../trpc';

export const flowRunRouter = createTRPCRouter({
  getRunIdFromEvent: protectedProcedure
    .input(
      z.object({
        eventId: z.string(),
      }),
    )
    .query(({ input }) => {
      return getFunctionRunFromEvent(inngestGraphQLClient, input.eventId);
    }),
});
