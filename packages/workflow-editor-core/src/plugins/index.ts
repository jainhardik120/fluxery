import { initTRPC } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import superjson from 'superjson';
import { treeifyError, ZodError } from 'zod';

import type {
  MiddlewareBuilder,
  MiddlewareFunction,
  ProcedureBuilder,
  RouterBuilder,
  TRPC_ERROR_CODE_KEY,
  TRPC_ERROR_CODE_NUMBER,
} from '@trpc/server/unstable-core-do-not-import';

type Context = {
  headers: Headers;
  setHeader: (key: string, value: string) => Promise<void>;
};
type Meta = object;

type ErrorShape = {
  data: {
    zodError: {
      errors: string[];
    } | null;
    code: TRPC_ERROR_CODE_KEY;
    httpStatus: number;
    path?: string;
    stack?: string;
  };
  message: string;
  code: TRPC_ERROR_CODE_NUMBER;
};

type UnsetMarker = 'unsetMarker' & {
  __brand: 'unsetMarker';
};

type RouterBuilderRoot = RouterBuilder<{
  ctx: Context;
  meta: Meta;
  errorShape: ErrorShape;
  transformer: true;
}>;

type ProcedureBuilderRoot = ProcedureBuilder<
  Context,
  Meta,
  object,
  UnsetMarker,
  UnsetMarker,
  UnsetMarker,
  UnsetMarker,
  false
>;

type MiddlewareBuilderRoot = <$ContextOverrides>(
  fn: MiddlewareFunction<Context, Meta, object, $ContextOverrides, unknown>,
) => MiddlewareBuilder<Context, Meta, $ContextOverrides, unknown>;

type BuiltRouter = ReturnType<RouterBuilderRoot>;

export type TRPCPluginContext = {
  router: RouterBuilderRoot;
  procedure: ProcedureBuilderRoot;
  middleware: MiddlewareBuilderRoot;
};

type TRPCHookPayload<Ctx extends object> = {
  ctx: Ctx;
  path: string;
  type: 'query' | 'mutation' | 'subscription';
  input: unknown;
};

export type TRPCCallHooks<Ctx extends object> = {
  preCall?: (payload: TRPCHookPayload<Ctx>) => void | Promise<void>;
  postCall?: (payload: TRPCHookPayload<Ctx> & { output: unknown }) => void | Promise<void>;
  onError?: (payload: TRPCHookPayload<Ctx> & { error: unknown }) => void | Promise<void>;
};

export type TRPCPlugin<Name extends string = string, Router extends BuiltRouter = BuiltRouter> = {
  name: Name;
  handler: (context: TRPCPluginContext) => Router;
  hooks?: TRPCCallHooks<Context>;
  __brand: 'TRPCPlugin';
};

export type HTTPPlugin<Endpoint extends string = string> = {
  handler: HttpHandler | Partial<Record<HttpMethod, HttpHandler>>;
  endpoint: Endpoint;
  __brand: 'HTTPPlugin';
};

export type InferTRPCPluginRouter<Plugin extends TRPCPlugin> = ReturnType<Plugin['handler']>;
export type InferTRPCPluginName<Plugin extends TRPCPlugin> = Plugin['name'];

export const defineTRPCPlugin = <const Name extends string, Router extends BuiltRouter>(opts: {
  name: Name;
  handlers: (context: TRPCPluginContext) => Router;
  hooks?: TRPCCallHooks<Context>;
}): TRPCPlugin<Name, Router> => {
  return {
    name: opts.name,
    handler: opts.handlers,
    hooks: opts.hooks,
    __brand: 'TRPCPlugin',
  };
};

type HttpHandler = (req: Request) => Promise<Response>;
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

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

export const defineHTTPPlugin = <const Endpoint extends string>(opts: {
  endpoint: Endpoint;
  handler: HttpHandler | Partial<Record<HttpMethod, HttpHandler>>;
}): HTTPPlugin<Endpoint> => {
  return {
    endpoint: opts.endpoint,
    handler: opts.handler,
    __brand: 'HTTPPlugin',
  };
};

export type PluginDefinition = TRPCPlugin | HTTPPlugin;

export const createAPI = (opts: {
  endpoint: string;
  plugins?: PluginDefinition[];
  createContext: (opts: { req: Request; resHeaders: Headers }) => Context | Promise<Context>;
  hooks?: TRPCCallHooks<Context>;
}): { handler: HttpHandler } => {
  const httpPlugins =
    (opts.plugins?.filter((plugin) => plugin.__brand === 'HTTPPlugin') as
      | HTTPPlugin[]
      | undefined) ?? [];
  const trpcPlugins =
    (opts.plugins?.filter((plugin) => plugin.__brand === 'TRPCPlugin') as
      | TRPCPlugin[]
      | undefined) ?? [];
  const httpPluginRouteMap = new Map<string, HTTPPlugin>();

  for (const plugin of httpPlugins) {
    const fullPath = joinPaths(opts.endpoint, plugin.endpoint);
    if (!httpPluginRouteMap.has(fullPath)) {
      // Preserve existing first-match behavior for duplicate plugin endpoints.
      httpPluginRouteMap.set(fullPath, plugin);
    }
  }

  const t = initTRPC.context<Context>().create({
    transformer: superjson,
    errorFormatter: ({ shape, error }) => ({
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? treeifyError(error.cause) : null,
      },
    }),
  });

  const withHooks = (
    procedure: ProcedureBuilderRoot,
    hooks: TRPCCallHooks<Context> | undefined,
  ) => {
    if (hooks === undefined) {
      return procedure;
    }
    return procedure.use(
      t.middleware(async ({ ctx, path, type, input, next }) => {
        const payload = {
          ctx,
          path,
          type,
          input,
        } satisfies TRPCHookPayload<Context>;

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

  const router = t.router(
    Object.fromEntries(
      trpcPlugins.map((plugin) => {
        const scopedProcedure = withHooks(withHooks(t.procedure, opts.hooks), plugin.hooks);
        const builtPluginRouter = plugin.handler({
          router: t.router,
          procedure: scopedProcedure,
          middleware: t.middleware,
        });
        return [plugin.name, builtPluginRouter];
      }),
    ),
  );

  const handler = (req: Request) => {
    const pathname = normalizePath(new URL(req.url).pathname);
    const matcher = httpPluginRouteMap.get(pathname);
    if (matcher !== undefined) {
      if (typeof matcher.handler === 'function') {
        return matcher.handler(req);
      }
      const method = req.method.toUpperCase() as HttpMethod;
      const methodHandler = matcher.handler[method];
      if (methodHandler === undefined) {
        throw new Error(`Method ${method} not implemented for endpoint ${matcher.endpoint}`);
      }
      return methodHandler(req);
    }
    return fetchRequestHandler({
      router: router,
      req,
      endpoint: opts.endpoint,
      createContext: (contextOpts) =>
        opts.createContext({ req, resHeaders: contextOpts.resHeaders }),
    });
  };
  return { handler };
};

export type Hooks = TRPCCallHooks<Context>;
