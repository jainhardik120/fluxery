import { fetchQuery } from '@/server/server';

import WorkflowClientComponent from './client-component';

import type { WorkflowId } from '@hardik-jain/workflow-editor';

const page = async (props: Readonly<PageProps<'/workflow/[id]'>>) => {
  const { id } = await props.params;
  const flowData = await fetchQuery((trpc) => trpc.flow.getFlowData.queryOptions(id));
  return <WorkflowClientComponent flowData={flowData} workflowId={id as WorkflowId} />;
};

export default page;
