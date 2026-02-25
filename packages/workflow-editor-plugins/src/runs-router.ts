import { defineTRPCPlugin } from '@hardik-jain/workflow-editor-core';
import { z } from 'zod';

export const runsPlugin = defineTRPCPlugin({
  name: 'runs',
  handlers: ({ router, procedure }) => {
    return router({
      helloRun: procedure
        .input(
          z.object({
            name: z.string(),
          }),
        )
        .query(({ input }) => {
          return `Hello ${input.name}`;
        }),
    });
  },
});

export type RunsPlugin = typeof runsPlugin;
