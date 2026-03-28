import { runsPlugin, type RunsPlugin } from '@fluxery/plugins/runs';
import { TRPCError } from '@trpc/server';

import { auth } from '@/lib/auth';
import { env } from '@/lib/env';

const SET_COOKIE_HEADER = 'set-cookie';

const assertAuthenticated = async (
  headers: Headers,
  setHeader: (key: string, value: string) => void | Promise<void>,
) => {
  const { response: session, headers: returnedHeaders } = await auth.api.getSession({
    headers,
    returnHeaders: true,
  });

  const setCookieValue = returnedHeaders.get(SET_COOKIE_HEADER);

  if (setCookieValue !== null) {
    await setHeader(SET_COOKIE_HEADER, setCookieValue);
  }

  if (session === null) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
};

export const createRunsApiPlugin = (): RunsPlugin =>
  runsPlugin(
    { inngestBaseUrl: env.INNGEST_BASE_URL },
    {
      preCall: async ({ ctx }) => {
        await assertAuthenticated(ctx.requestHeaders, ctx.setResponseHeader);
      },
    },
  );
