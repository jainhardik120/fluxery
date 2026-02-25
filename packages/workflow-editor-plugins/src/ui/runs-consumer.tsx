'use client';

import { useTRPCPluginAPIs } from '@hardik-jain/workflow-editor-ui';
import { useQuery } from '@tanstack/react-query';

import type { RunsPlugin } from '../runs-router';

export const RunsConsumerDemo = () => {
  const { client: trpc } = useTRPCPluginAPIs<RunsPlugin>('runs');
  const { data } = useQuery(trpc.helloRun.queryOptions({ name: 'World' }));
  return <p>{typeof data === 'string' ? data : ''}</p>;
};
