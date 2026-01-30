import { createLoader, parseAsString } from 'nuqs/server';

import { fetchQuery } from '@/server/server';

import WorkflowClientComponent from './client-component';

const runIdParser = {
  runId: parseAsString,
};
const loader = createLoader(runIdParser);

const page = async (props: Readonly<PageProps<'/workflow/[id]'>>) => {
  const { id } = await props.params;
  const pageParams = await loader(props.searchParams);
  const flowData = await fetchQuery((trpc) => trpc.flow.getFlowData.queryOptions(id));
  return <WorkflowClientComponent flowData={flowData} runId={pageParams.runId} workflowId={id} />;
};

export default page;
