import { env } from '@/lib/env';
import logger from '@/lib/logger';

const SCHEDULER_REQUEST_TIMEOUT_MS = 5000;

const buildSchedulerUrl = (path: string): string => {
  const baseUrl = env.SCHEDULER_BASE_URL.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
};

const notifyScheduler = async (path: string, payload: Record<string, unknown>): Promise<void> => {
  try {
    const response = await fetch(buildSchedulerUrl(path), {
      body: JSON.stringify(payload),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
      signal: AbortSignal.timeout(SCHEDULER_REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      logger.warn('Scheduler notification failed', {
        path,
        payload,
        schedulerBaseUrl: env.SCHEDULER_BASE_URL,
        status: response.status,
        responseText: await response.text(),
      });
    }
  } catch (error) {
    logger.warn('Scheduler notification could not be delivered', {
      path,
      payload,
      schedulerBaseUrl: env.SCHEDULER_BASE_URL,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

export const notifySchedulerUpsertCronTrigger = async (trigger: {
  cronExpression: string;
  cronTriggerId: string;
  flowId: string;
  nodeId: string;
}): Promise<void> => {
  logger.info('Notifying scheduler of upserted cron trigger', {
    cronTriggerId: trigger.cronTriggerId,
    flowId: trigger.flowId,
    nodeId: trigger.nodeId,
  });
  await notifyScheduler('/api/cron-triggers/upsert', trigger);
};

export const notifySchedulerDeleteCronTrigger = async (cronTriggerId: string): Promise<void> => {
  await notifyScheduler('/api/cron-triggers/delete', {
    cronTriggerId,
  });
};
