'use client';

import { createContext, useContext, useState } from 'react';

import {
  type InferTRPCPluginName,
  type InferTRPCPluginRouter,
  type TRPCPlugin,
  type TRPCClient,
} from '@fluxery/core';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createTRPCClient } from '@trpc/client';
import {
  createTRPCContext,
  type DefaultFeatureFlags,
  type TRPCOptionsProxy,
} from '@trpc/tanstack-react-query';
import { ReactFlowProvider } from '@xyflow/react';

import { getQueryClient } from './flow-query-client';
import { createTRPCLinks } from './trpc-links';
import { useFluxeryEditorState } from './use-fluxery-editor-state';

import type {
  FluxeryContextValue,
  FluxeryProviderProps,
  PluginTRPCProviderProps,
} from './flow-types';

const FluxeryContext = createContext<FluxeryContextValue | null>(null);

const { useTRPC, TRPCProvider } = createTRPCContext();

const FluxeryProviderBody = <Context extends object>({
  children,
  queryClient,
  ...props
}: FluxeryProviderProps<Context> & { queryClient: QueryClient }) => {
  const trpc = useTRPC();
  const value = useFluxeryEditorState({
    ...props,
    queryClient,
    trpc,
  });

  return (
    <FluxeryContext.Provider value={value as FluxeryContextValue}>
      {children}
    </FluxeryContext.Provider>
  );
};

export const PluginTRPCProvider = ({
  children,
  pluginContext,
  queryClient: providedQueryClient,
}: PluginTRPCProviderProps) => {
  const queryClient = providedQueryClient ?? getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient({
      links: createTRPCLinks(pluginContext.baseUrl, pluginContext.endpoint),
    }),
  );

  return (
    <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
      {children}
    </TRPCProvider>
  );
};

export const FluxeryProvider = <Context extends object>(
  props: FluxeryProviderProps<Context> & {
    queryClient?: QueryClient;
  },
) => {
  const queryClient = props.queryClient ?? getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient({
      links: createTRPCLinks(props.pluginContext.baseUrl, props.pluginContext.endpoint),
    }),
  );
  return (
    <ReactFlowProvider>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
          <FluxeryProviderBody {...props} queryClient={queryClient} />
        </TRPCProvider>
      </QueryClientProvider>
    </ReactFlowProvider>
  );
};

export const useFlow = () => {
  const context = useContext(FluxeryContext);
  if (context === null) {
    throw new Error('useFlow must be used within a FluxeryProvider');
  }
  return context;
};

export const getTRPCPluginAPIs = <Plugin extends TRPCPlugin>(
  trpc: TRPCClient,
  name: InferTRPCPluginName<Plugin>,
) => {
  return trpc[name] as TRPCOptionsProxy<InferTRPCPluginRouter<Plugin>, DefaultFeatureFlags>;
};

export const useTRPCPluginAPIs = <Plugin extends TRPCPlugin>(name: InferTRPCPluginName<Plugin>) => {
  const trpc = useTRPC();
  const client = getTRPCPluginAPIs(trpc, name);
  return { client };
};
