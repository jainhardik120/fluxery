'use client';

import { useState } from 'react';

import { useTRPCSubscription } from '@/server/react';

const SubscriptionTest = () => {
  const [data, setData] = useState<string[]>([]);
  useTRPCSubscription((trpc) =>
    trpc.flowRuns.createFlow.subscriptionOptions(
      { id: 'flow1' },
      {
        onData: (newData) => {
          setData((prev) => [...prev, newData.data]);
        },
      },
    ),
  );
  return (
    <div>
      {data.map((d) => (
        <div key={d}>{d}</div>
      ))}
    </div>
  );
};

export default SubscriptionTest;
