import { and, eq, isNotNull, ne } from 'drizzle-orm';

import { db } from './client';
import { flowTriggers } from './schema';

import type { CronFlowTrigger } from '../types';

const EMPTY_STRING = '';

export const listActiveCronTriggers = async (): Promise<CronFlowTrigger[]> => {
  const rows = await db
    .select({
      cronExpression: flowTriggers.cronExpression,
      flowId: flowTriggers.flowId,
      id: flowTriggers.id,
      name: flowTriggers.name,
      payload: flowTriggers.payload,
    })
    .from(flowTriggers)
    .where(
      and(
        eq(flowTriggers.type, 'cron'),
        eq(flowTriggers.enabled, true),
        isNotNull(flowTriggers.cronExpression),
        ne(flowTriggers.cronExpression, EMPTY_STRING),
      ),
    );

  return rows.flatMap((row) => {
    if (row.cronExpression === null) {
      return [];
    }

    return [
      {
        cronExpression: row.cronExpression.trim(),
        flowId: row.flowId,
        id: row.id,
        name: row.name,
        payload: row.payload ?? null,
      },
    ];
  });
};
