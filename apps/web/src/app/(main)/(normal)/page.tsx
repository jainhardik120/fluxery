import Link from 'next/link';

import { fetchQuery } from '@/server/server';

import CreateFlowDialog from '../create-flow-dialog';

const HomePage = async () => {
  const flows = await fetchQuery((trpc) => trpc.flow.listFlows.queryOptions());
  return (
    <div>
      <CreateFlowDialog />
      <div>
        {flows.map((flow) => (
          <Link key={flow.id} href={`/workflow/${flow.id}`}>
            {flow.title}
          </Link>
        ))}
      </div>
    </div>
  );
};

export default HomePage;
