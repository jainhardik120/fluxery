import { createApiHandler } from '@fluxery/core';

import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';

import {
  createAiApiPlugin,
  createBlocksApiPlugin,
  createCronTriggerApiPlugin,
  createEventTriggerApiPlugin,
  createHttpTriggerApiPlugin,
  createInngestApiPlugin,
  createManualTriggerApiPlugin,
  createRunsApiPlugin,
} from './plugins';

const { handler: rawHandler } = createApiHandler({
  basePath: '/api/plugins',
  plugins: [
    createBlocksApiPlugin(),
    createRunsApiPlugin(),
    createInngestApiPlugin(),
    createAiApiPlugin(),
    createManualTriggerApiPlugin(),
    createCronTriggerApiPlugin(),
    createEventTriggerApiPlugin(),
    createHttpTriggerApiPlugin(),
  ],
  createContext: ({ req, resHeaders }) => ({
    requestHeaders: req.headers,
    setResponseHeader: (key, value) => setCookieHeader(key, value, resHeaders),
  }),
});

const handler = withRequestContext(rawHandler);

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
