'use client';

import { useState } from 'react';

import { trpc } from '@/server/react';

const SubscriptionTest = () => {
  const [data, setData] = useState<string[]>([]);
  trpc.flowRuns.createFlow.useSubscription(
    { id: 'flow1' },
    {
      onData: (newData) => {
        setData((prev) => [...prev, newData.data]);
      },
    },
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
