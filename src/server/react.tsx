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
import { createTRPCReact } from '@trpc/react-query';
import { createTRPCContext } from '@trpc/tanstack-react-query';

import { type AppRouter } from '@/server/routers';
import { createQueryClient, links } from '@/server/utils';

const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

let clientQueryClientSingleton: QueryClient | undefined = undefined;
const getQueryClient = (): QueryClient => {
  if (typeof window === 'undefined') {
    return createQueryClient();
  }
  clientQueryClientSingleton ??= createQueryClient();
  return clientQueryClientSingleton;
};

export const trpc = createTRPCReact<AppRouter>();

export const TRPCReactProvider = (props: { readonly children: React.ReactNode }) => {
  const queryClient = getQueryClient();

  const [trpcClient] = useState(() =>
    trpc.createClient({
      links,
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider queryClient={queryClient} trpcClient={trpcClient}>
        <trpc.Provider client={trpcClient} queryClient={queryClient}>
          {props.children}
        </trpc.Provider>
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

export const useTRPCSubscription = () => {};
