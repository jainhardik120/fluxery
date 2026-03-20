import { describe, expect, it, vi } from 'vitest';

import { createAPI, defineHTTPPlugin } from '../plugins';

describe('createAPI HTTP plugin routing', () => {
  it('routes nested paths to the matching HTTP plugin endpoint prefix', async () => {
    const handlerSpy = vi.fn(async () => new Response('ok'));
    const { handler } = createAPI({
      endpoint: '/api/plugins',
      plugins: [
        defineHTTPPlugin({
          endpoint: '/ai',
          handler: handlerSpy,
        }),
      ],
      createContext: ({ req }) => ({
        headers: req.headers,
        setHeader: async () => undefined,
      }),
    });

    const response = await handler(
      new Request('https://example.com/api/plugins/ai/generate-workflow', { method: 'POST' }),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('ok');
    expect(handlerSpy).toHaveBeenCalledTimes(1);
  });

  it('exposes the remaining path relative to the matched HTTP plugin endpoint', async () => {
    const handlerSpy = vi.fn(async (_request, context) =>
      Response.json(context.getRemainingPath()),
    );
    const { handler } = createAPI({
      endpoint: '/api/plugins',
      plugins: [
        defineHTTPPlugin({
          endpoint: '/ai',
          handler: handlerSpy,
        }),
      ],
      createContext: ({ req }) => ({
        headers: req.headers,
        setHeader: async () => undefined,
      }),
    });

    const response = await handler(
      new Request('https://example.com/api/plugins/ai/generate-workflow', { method: 'POST' }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toBe('generate-workflow');
    expect(handlerSpy).toHaveBeenCalledTimes(1);
  });

  it('does not match partial path segments for HTTP plugin endpoints', async () => {
    const handlerSpy = vi.fn(async () => new Response('ok'));
    const { handler } = createAPI({
      endpoint: '/api/plugins',
      plugins: [
        defineHTTPPlugin({
          endpoint: '/ai',
          handler: handlerSpy,
        }),
      ],
      createContext: ({ req }) => ({
        headers: req.headers,
        setHeader: async () => undefined,
      }),
    });

    const response = await handler(
      new Request('https://example.com/api/plugins/air', { method: 'GET' }),
    );

    expect(response.status).toBe(404);
    expect(handlerSpy).not.toHaveBeenCalled();
  });

  it('prefers the most specific HTTP plugin endpoint for overlapping prefixes', async () => {
    const baseHandler = vi.fn(async () => new Response('base'));
    const nestedHandler = vi.fn(async () => new Response('nested'));
    const { handler } = createAPI({
      endpoint: '/api/plugins',
      plugins: [
        defineHTTPPlugin({
          endpoint: '/ai',
          handler: baseHandler,
        }),
        defineHTTPPlugin({
          endpoint: '/ai/generate-workflow',
          handler: nestedHandler,
        }),
      ],
      createContext: ({ req }) => ({
        headers: req.headers,
        setHeader: async () => undefined,
      }),
    });

    const response = await handler(
      new Request('https://example.com/api/plugins/ai/generate-workflow/stream', {
        method: 'POST',
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('nested');
    expect(baseHandler).not.toHaveBeenCalled();
    expect(nestedHandler).toHaveBeenCalledTimes(1);
  });
});
