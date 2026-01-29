import SubscriptionTest from './subscription-test';

const page = async (props: Readonly<PageProps<'/workflow/[id]'>>) => {
  const { id } = await props.params;
  return (
    <div>
      {id}
      <SubscriptionTest />
    </div>
  );
};

export default page;
