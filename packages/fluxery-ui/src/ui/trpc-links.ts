import { httpBatchLink, httpSubscriptionLink, loggerLink, splitLink } from '@trpc/client';
import { SuperJSON } from 'superjson';

export const createTRPCLinks = (baseUrl: string, endpoint: string) => [
  loggerLink({
    enabled: (op) =>
      process.env.NODE_ENV === 'development' ||
      (op.direction === 'down' && op.result instanceof Error),
  }),
  splitLink({
    condition: (op) => op.type === 'subscription',
    true: httpSubscriptionLink({
      transformer: SuperJSON,
      url: `${baseUrl}${endpoint}`,
    }),
    false: httpBatchLink({
      transformer: SuperJSON,
      url: `${baseUrl}${endpoint}`,
      headers: () => {
        const headers = new Headers();
        headers.set('x-trpc-source', 'nextjs-react');
        return headers;
      },
    }),
  }),
];
