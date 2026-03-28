import { initTRPC, type AnyRouter } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { treeifyError, ZodError } from 'zod';

type MaybePromise<T> = T | Promise<T>;

export type ApiRequestContext = {
  requestHeaders: Headers;
  setResponseHeader: (key: string, value: string) => MaybePromise<void>;
};

export type ApiHookPayload<Ctx extends object> = {
  ctx: Ctx;
  path: string;
  type: 'query' | 'mutation' | 'subscription';
  input: unknown;
};

export type ApiHooks<Ctx extends object = ApiRequestContext> = {
  preCall?: (payload: ApiHookPayload<Ctx>) => MaybePromise<void>;
  postCall?: (payload: ApiHookPayload<Ctx> & { output: unknown }) => MaybePromise<void>;
  onError?: (payload: ApiHookPayload<Ctx> & { error: unknown }) => MaybePromise<void>;
};

const trpc = initTRPC.context<ApiRequestContext>().create({
  transformer: superjson,
  errorFormatter: ({ shape, error }) => ({
    ...shape,
    data: {
      ...shape.data,
      zodError: error.cause instanceof ZodError ? treeifyError(error.cause) : null,
    },
  }),
});

export type TrpcApiPluginContext = {
  router: typeof trpc.router;
  procedure: typeof trpc.procedure;
  middleware: typeof trpc.middleware;
};

export type TrpcApiPlugin<Name extends string = string, Router extends AnyRouter = AnyRouter> = {
  kind: 'trpc';
  name: Name;
  createRouter: (context: TrpcApiPluginContext) => Router;
  hooks?: ApiHooks<ApiRequestContext>;
};

export type HttpMethod = 'DELETE' | 'GET' | 'HEAD' | 'OPTIONS' | 'PATCH' | 'POST' | 'PUT';

export type HttpRequestContext = {
  path: string;
  fullPath: string;
  pathname: string;
  getRemainingPath: () => string;
};

export type HttpHandler = (request: Request, context: HttpRequestContext) => MaybePromise<Response>;

export type HttpApiPlugin<Path extends string = string> = {
  kind: 'http';
  path: Path;
  handler: HttpHandler | Partial<Record<HttpMethod, HttpHandler>>;
};

export type ApiPlugin = TrpcApiPlugin | HttpApiPlugin;

export type InferTrpcPluginRouter<Plugin extends TrpcApiPlugin> = ReturnType<
  Plugin['createRouter']
>;
export type InferTrpcPluginName<Plugin extends TrpcApiPlugin> = Plugin['name'];

export const defineTrpcPlugin = <const Name extends string, Router extends AnyRouter>(opts: {
  name: Name;
  createRouter: (context: TrpcApiPluginContext) => Router;
  hooks?: ApiHooks<ApiRequestContext>;
}): TrpcApiPlugin<Name, Router> => {
  return {
    kind: 'trpc',
    name: opts.name,
    createRouter: opts.createRouter,
    hooks: opts.hooks,
  };
};

export const defineHttpPlugin = <const Path extends string>(opts: {
  path: Path;
  handler: HttpHandler | Partial<Record<HttpMethod, HttpHandler>>;
}): HttpApiPlugin<Path> => {
  return {
    kind: 'http',
    path: opts.path,
    handler: opts.handler,
  };
};

type HttpPluginRoute = {
  fullPath: string;
  plugin: HttpApiPlugin;
};

const normalizePath = (path: string) => {
  const withLeadingSlash = path.startsWith('/') ? path : `/${path}`;
  const collapsedSlashes = withLeadingSlash.replace(/\/{2,}/g, '/');
  if (collapsedSlashes.length > 1 && collapsedSlashes.endsWith('/')) {
    return collapsedSlashes.slice(0, -1);
  }
  return collapsedSlashes;
};

const joinPaths = (base: string, suffix: string) => {
  const normalizedBase = normalizePath(base);
  const normalizedSuffix = normalizePath(suffix);

  if (normalizedSuffix === '/') {
    return normalizedBase;
  }

  if (normalizedBase === '/') {
    return normalizedSuffix;
  }

  return `${normalizedBase}${normalizedSuffix}`;
};

const matchesHttpPluginPath = (pluginPath: string, pathname: string) => {
  if (pluginPath === pathname) {
    return true;
  }

  if (pluginPath === '/') {
    return pathname.startsWith('/');
  }

  return pathname.startsWith(`${pluginPath}/`);
};

const getRemainingHttpPluginPath = (pluginPath: string, pathname: string) => {
  if (pluginPath === pathname) {
    return '';
  }

  if (pluginPath === '/') {
    return pathname.slice(1);
  }

  return pathname.slice(pluginPath.length + 1);
};

const isPluginGroup = (
  plugin: ApiPlugin | ReadonlyArray<ApiPlugin>,
): plugin is ReadonlyArray<ApiPlugin> => Array.isArray(plugin);

const flattenPlugins = (
  plugins: ReadonlyArray<ApiPlugin | ReadonlyArray<ApiPlugin>> | undefined,
): ApiPlugin[] => {
  if (plugins === undefined) {
    return [];
  }

  const flattened: ApiPlugin[] = [];
  for (const plugin of plugins) {
    if (isPluginGroup(plugin)) {
      flattened.push(...plugin);
    } else {
      flattened.push(plugin);
    }
  }

  return flattened;
};

const withHooks = (
  procedure: typeof trpc.procedure,
  hooks: ApiHooks<ApiRequestContext> | undefined,
) => {
  if (hooks === undefined) {
    return procedure;
  }

  return procedure.use(
    trpc.middleware(async ({ ctx, path, type, input, next }) => {
      const payload: ApiHookPayload<ApiRequestContext> = {
        ctx,
        path,
        type,
        input,
      };

      await hooks.preCall?.(payload);

      try {
        const result = await next();
        if (result.ok) {
          await hooks.postCall?.({
            ...payload,
            output: result.data,
          });
        }
        return result;
      } catch (error) {
        await hooks.onError?.({
          ...payload,
          error,
        });
        throw error;
      }
    }),
  );
};

const resolveHttpMethodHandler = (
  plugin: HttpApiPlugin,
  requestMethod: string,
): HttpHandler | undefined => {
  if (typeof plugin.handler === 'function') {
    return plugin.handler;
  }

  const method = requestMethod.toUpperCase() as HttpMethod;
  return plugin.handler[method];
};

export const createApiHandler = (opts: {
  basePath: string;
  plugins?: ReadonlyArray<ApiPlugin | ReadonlyArray<ApiPlugin>>;
  createContext: (opts: { req: Request; resHeaders: Headers }) => MaybePromise<ApiRequestContext>;
  hooks?: ApiHooks<ApiRequestContext>;
}): { handler: (request: Request) => Promise<Response> } => {
  const plugins = flattenPlugins(opts.plugins);
  const trpcPlugins = plugins.filter((plugin): plugin is TrpcApiPlugin => plugin.kind === 'trpc');
  const httpPlugins = plugins.filter((plugin): plugin is HttpApiPlugin => plugin.kind === 'http');

  const routerEntries = new Map<string, AnyRouter>();
  for (const plugin of trpcPlugins) {
    if (routerEntries.has(plugin.name)) {
      throw new Error(`Duplicate tRPC plugin name '${plugin.name}'`);
    }

    const scopedProcedure = withHooks(withHooks(trpc.procedure, opts.hooks), plugin.hooks);
    routerEntries.set(
      plugin.name,
      plugin.createRouter({
        router: trpc.router,
        procedure: scopedProcedure,
        middleware: trpc.middleware,
      }),
    );
  }

  const httpPluginRoutes: HttpPluginRoute[] = [];
  for (const plugin of httpPlugins) {
    const fullPath = joinPaths(opts.basePath, plugin.path);
    if (httpPluginRoutes.some((route) => route.fullPath === fullPath)) {
      throw new Error(`Duplicate HTTP plugin path '${fullPath}'`);
    }
    httpPluginRoutes.push({ fullPath, plugin });
  }

  httpPluginRoutes.sort((left, right) => right.fullPath.length - left.fullPath.length);
  const router = trpc.router(Object.fromEntries(routerEntries));

  const handler = async (request: Request): Promise<Response> => {
    const pathname = normalizePath(new URL(request.url).pathname);
    const matchedRoute = httpPluginRoutes.find((route) =>
      matchesHttpPluginPath(route.fullPath, pathname),
    );

    if (matchedRoute !== undefined) {
      const requestContext: HttpRequestContext = {
        path: matchedRoute.plugin.path,
        fullPath: matchedRoute.fullPath,
        pathname,
        getRemainingPath: () => getRemainingHttpPluginPath(matchedRoute.fullPath, pathname),
      };
      const httpHandler = resolveHttpMethodHandler(matchedRoute.plugin, request.method);
      if (httpHandler === undefined) {
        return new Response('Method Not Allowed', { status: 405 });
      }

      return httpHandler(request, requestContext);
    }

    return fetchRequestHandler({
      router,
      req: request,
      endpoint: opts.basePath,
      createContext: ({ resHeaders }) => opts.createContext({ req: request, resHeaders }),
    });
  };

  return { handler };
};
