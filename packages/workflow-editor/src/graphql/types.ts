/* eslint-disable @typescript-eslint/no-explicit-any */

import type { RunTraceSpanStatus } from './graphql';

export type RunTraceSpan = {
  __typename?: 'RunTraceSpan';
  name: string;
  status: RunTraceSpanStatus;
  attempts?: number | null;
  queuedAt: any;
  startedAt?: any;
  endedAt?: any;
  outputID?: string | null;
  childrenSpans: Array<{
    __typename?: 'RunTraceSpan';
    name: string;
    status: RunTraceSpanStatus;
    attempts?: number | null;
    queuedAt: any;
    startedAt?: any;
    endedAt?: any;
    outputID?: string | null;
  }>;
};
