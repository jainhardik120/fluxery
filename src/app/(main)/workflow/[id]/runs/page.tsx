import { RunsV2OrderByField } from '@/lib/graphql/graphql';
import { fetchQuery } from '@/server/server';

const page = async (props: Readonly<PageProps<'/workflow/[id]'>>) => {
  const { id } = await props.params;
  const flowData = await fetchQuery((trpc) =>
    trpc.flowRuns.getRuns.queryOptions({
      startTime: '2026-01-26T19:01:40.558Z',
      timeField: RunsV2OrderByField.QueuedAt,
      celQuery: `event.data.workflowId == "${id}"`,
      preview: true,
    }),
  );
  return <pre>{JSON.stringify(flowData, null, 2)}</pre>;
};

export default page;
