import { AsyncLocalStorage } from 'node:async_hooks';

import { headers } from 'next/headers';

export interface RequestContext {
  requestId: string;
  method: string;
  path: string;
}

export const requestContextStorage = new AsyncLocalStorage<RequestContext>();

export const withRequestContext = <TArgs extends Array<unknown>, TReturn>(
  fn: (...args: TArgs) => Promise<TReturn>,
): ((...args: TArgs) => Promise<TReturn>) => {
  return async (...args: TArgs): Promise<TReturn> => {
    const headerStore = await headers();
    const requestId = headerStore.get('x-request-id') ?? 'unknown';
    const method = headerStore.get('x-request-method') ?? 'unknown';
    const path = headerStore.get('x-request-path') ?? 'unknown';

    return requestContextStorage.run({ requestId, method, path }, () => fn(...args));
  };
};
