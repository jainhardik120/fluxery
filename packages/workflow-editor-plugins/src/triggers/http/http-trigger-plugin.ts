import { defineTRPCPlugin, type Hooks } from '@fluxery/core';
import { z } from 'zod';

import { type SerializableObjectRecord } from '../types';

const TOKEN_LENGTH_TO_DISPLAY = 4;

type TokenInfo = {
  id: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  token: string;
};

export const httpTriggerPlugin = <
  ExtraContext extends SerializableObjectRecord = SerializableObjectRecord,
>(
  callbacks: {
    listTokens: (input: { extras: ExtraContext; nodeId: string }) => Promise<TokenInfo[]>;
    createToken: (input: { extras: ExtraContext; nodeId: string }) => Promise<{ token: string }>;
    deleteToken: (input: { id: string }) => Promise<void>;
  },
  hooks?: Hooks,
) =>
  defineTRPCPlugin({
    name: 'http-trigger',
    hooks,
    handlers: ({ router, procedure }) => {
      return router({
        listTokens: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .query(async ({ input }) => {
            const extras = input.extras as ExtraContext;
            const rawTokens = await callbacks.listTokens({ ...input, extras });
            return rawTokens.map((token) => ({
              ...token,
              displayToken: `${token.token.slice(0, TOKEN_LENGTH_TO_DISPLAY)}...${token.token.slice(-TOKEN_LENGTH_TO_DISPLAY)}`,
            }));
          }),
        createToken: procedure
          .input(
            z.object({
              nodeId: z.string().brand('nodeId'),
              extras: z.record(z.string(), z.unknown()).optional(),
            }),
          )
          .mutation(({ input }) => {
            const extras = input.extras as ExtraContext;
            // Here we will return the complete token, as it has to be displayed to the user once created, and the complete token will not be retrievable again after this for security reasons.
            return callbacks.createToken({ ...input, extras });
          }),
        deleteToken: procedure
          .input(
            z.object({
              id: z.string(),
            }),
          )
          .mutation(({ input }) => {
            return callbacks.deleteToken(input);
          }),
      });
    },
  });

export type HttpTriggerPlugin = ReturnType<typeof httpTriggerPlugin>;
