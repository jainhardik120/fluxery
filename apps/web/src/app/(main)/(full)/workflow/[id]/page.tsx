import { fetchQuery } from '@/server/server';

import WorkflowClientComponent from './client-component';

const page = async (props: Readonly<PageProps<'/workflow/[id]'>>) => {
  const { id } = await props.params;
  const flowData = await fetchQuery((trpc) => trpc.flow.getFlowData.queryOptions(id));
  return <WorkflowClientComponent flowData={flowData} workflowId={id} />;
};

export default page;
