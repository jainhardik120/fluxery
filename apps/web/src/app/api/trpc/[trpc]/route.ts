import { cookies } from 'next/headers';

import { type FetchCreateContextFnOptions, fetchRequestHandler } from '@trpc/server/adapters/fetch';
import setCookieParser from 'set-cookie-parser';

import logger from '@/lib/logger';
import { withRequestContext } from '@/lib/request-context';
import { appRouter } from '@/server/routers';
import { createTRPCContext } from '@/server/trpc';

const createContext = (req: Request, opts: FetchCreateContextFnOptions) => {
  return createTRPCContext({
    headers: req.headers,
    setHeader: async (key, value) => {
      if (key.toLowerCase() === 'set-cookie') {
        const cookieStrings = setCookieParser.splitCookiesString(value);
        const cookieObjects = cookieStrings.map((c) => setCookieParser.parseString(c));
        const cookieStore = await cookies();
        for (const c of cookieObjects) {
          cookieStore.set({
            name: c.name,
            value: c.value,
            httpOnly: c.httpOnly,
            secure: c.secure,
            path: c.path,
            expires: c.expires,
            sameSite: c.sameSite as 'lax' | 'strict' | 'none' | undefined,
          });
        }
      } else {
        opts.resHeaders.set(key, value);
      }
    },
  });
};

const handler = withRequestContext((req: Request) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: (opts) => createContext(req, opts),
    onError: ({ path, error }) => {
      logger.error(`tRPC failed on ${path ?? '<no-path>'}: ${error.message}`);
    },
  }),
);

export { handler as GET, handler as POST };
