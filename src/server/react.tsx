'use client';

import { useState } from 'react';

import {
  QueryClientProvider,
  type QueryKey,
  useQueryClient,
  type QueryClient,
  useMutation,
  type UseMutationOptions,
  type DefaultError,
  type UndefinedInitialDataOptions,
  useQuery,
} from '@tanstack/react-query';
import { createTRPCClient } from '@trpc/react-query';
import {
  createTRPCContext,
  useSubscription,
  type FeatureFlags,
  type TRPCQueryKey,
  type TRPCQueryOptionsResult,
} from '@trpc/tanstack-react-query';

import { type AppRouter } from '@/server/routers';
import { createQueryClient, links } from '@/server/utils';

import type { TRPCConnectionState } from '@trpc/client/unstable-internals';
import type { Unsubscribable } from '@trpc/server/observable';
import type { inferAsyncIterableYield } from '@trpc/server/unstable-core-do-not-import';

const trpcContext = createTRPCContext<AppRouter>();
export const { useTRPC } = trpcContext;
const { TRPCProvider } = trpcContext;

let clientQueryClientSingleton: QueryClient | undefined = undefined;
const getQueryClient = (): QueryClient => {
  if (typeof window === 'undefined') {
    return createQueryClient();
  }
  clientQueryClientSingleton ??= createQueryClient();
  return clientQueryClientSingleton;
};

interface UnusedSkipTokenTRPCSubscriptionOptionsIn<TOutput, TError> {
  onStarted?: () => void;
  onData?: (data: inferAsyncIterableYield<TOutput>) => void;
  onError?: (err: TError) => void;
  onConnectionStateChange?: (state: TRPCConnectionState<TError>) => void;
}

interface TRPCSubscriptionOptionsOut<TOutput, TError, TFeatureFlags extends FeatureFlags>
  extends UnusedSkipTokenTRPCSubscriptionOptionsIn<TOutput, TError>, TRPCQueryOptionsResult {
  enabled: boolean;
  queryKey: TRPCQueryKey<TFeatureFlags['keyPrefix']>;
  subscribe: (
    innerOpts: UnusedSkipTokenTRPCSubscriptionOptionsIn<TOutput, TError>,
  ) => Unsubscribable;
}

export const TRPCReactProvider = (props: { readonly children: React.ReactNode }) => {
  const queryClient = getQueryClient();

  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({
      links,
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
        {props.children}
      </TRPCProvider>
    </QueryClientProvider>
  );
};

export const useInvalidateQuery = () => {
  const queryClient = useQueryClient();
  const trpc = useTRPC();
  return async (
    queryFn: (apiInstance: typeof trpc) => {
      queryKey: () => QueryKey;
    },
  ) => {
    const queryKey = queryFn(trpc).queryKey();
    await queryClient.invalidateQueries({
      queryKey,
    });
  };
};

export const useTRPCMutation = <
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
  TOnMutateResult = unknown,
>(
  options: (
    api: ReturnType<typeof useTRPC>,
  ) => UseMutationOptions<TData, TError, TVariables, TOnMutateResult>,
) => {
  const trpc = useTRPC();
  const mutationOptions = options(trpc);
  return useMutation(mutationOptions);
};

export const useTRPCQuery = <
  TQueryFnData = unknown,
  TError = DefaultError,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  options: (
    api: ReturnType<typeof useTRPC>,
  ) => UndefinedInitialDataOptions<TQueryFnData, TError, TData, TQueryKey>,
) => {
  const trpc = useTRPC();
  const queryOptions = options(trpc);
  return useQuery(queryOptions);
};

export const useTRPCSubscription = <TOutput, TError, TFeatureFlags extends FeatureFlags>(
  options: (
    api: ReturnType<typeof useTRPC>,
  ) => TRPCSubscriptionOptionsOut<TOutput, TError, TFeatureFlags>,
) => {
  const trpc = useTRPC();
  const queryOptions = options(trpc);
  return useSubscription(queryOptions);
};
