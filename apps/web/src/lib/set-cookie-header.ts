import { cookies } from 'next/headers';

import setCookieParser from 'set-cookie-parser';

import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';

export const setCookieHeader = async (
  key: string,
  value: string,
  opts: FetchCreateContextFnOptions,
) => {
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
};
