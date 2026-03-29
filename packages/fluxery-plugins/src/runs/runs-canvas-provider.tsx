'use client';

import { useMemo } from 'react';

import { FluxeryCanvasProvider, useFlow } from '@fluxery/ui';

export const RunsCanvasProvider = ({
  children,
  selectedRunId,
}: {
  children: React.ReactNode;
  selectedRunId?: string;
}) => {
  const { flow } = useFlow();
  const value = useMemo(
    () => ({
      flowView: selectedRunId === undefined ? undefined : flow,
    }),
    [flow, selectedRunId],
  );

  return <FluxeryCanvasProvider value={value}>{children}</FluxeryCanvasProvider>;
};
