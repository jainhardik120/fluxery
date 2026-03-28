import { HydrateClient, prefetch } from '@/server/server';

import Table from './table';

const HomePage = async () => {
  prefetch((trpc) => trpc.flow.listFlows.queryOptions());
  return (
    <HydrateClient>
      <Table />
    </HydrateClient>
  );
};

export default HomePage;
