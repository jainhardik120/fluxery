import { TRPCError } from '@trpc/server';

import { auth } from '@/lib/auth';

import type { ApiRequestContext } from '@fluxery/core';

const SET_COOKIE_HEADER = 'set-cookie';

export const requirePluginSession = async (ctx: ApiRequestContext) => {
  const { response: session, headers } = await auth.api.getSession({
    headers: ctx.requestHeaders,
    returnHeaders: true,
  });

  const setCookieValue = headers.get(SET_COOKIE_HEADER);
  if (setCookieValue !== null) {
    await ctx.setResponseHeader(SET_COOKIE_HEADER, setCookieValue);
  }

  if (session === null) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  return session;
};
