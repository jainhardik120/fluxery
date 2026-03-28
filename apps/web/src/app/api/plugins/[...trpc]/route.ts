import { createAPI } from '@fluxery/core';

import { withRequestContext } from '@/lib/request-context';
import { setCookieHeader } from '@/lib/set-cookie-header';

import {
  createAiApiPlugin,
  createCronTriggerApiPlugin,
  createEventTriggerApiPlugin,
  createHttpTriggerApiPlugin,
  createInngestApiPlugin,
  createManualTriggerApiPlugin,
  createRunsApiPlugin,
} from './plugins';

const { handler: rawHandler } = createAPI({
  endpoint: '/api/plugins',
  plugins: [
    createRunsApiPlugin(),
    createInngestApiPlugin(),
    createAiApiPlugin(),
    createManualTriggerApiPlugin(),
    createCronTriggerApiPlugin(),
    createEventTriggerApiPlugin(),
    createHttpTriggerApiPlugin(),
  ],
  createContext: ({ req, resHeaders }) => ({
    headers: req.headers,
    setHeader: (key, value) => setCookieHeader(key, value, resHeaders),
  }),
});

const handler = withRequestContext(rawHandler);

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
