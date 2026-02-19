import { Queue, QueueEvents, Worker } from 'bullmq';

import { env } from './env';
import logger from './logger';

import type { CronFlowTrigger, FlowJobData } from './types';

const QUEUE_NAME = 'flow-scheduler-jobs';
const MAX_JOB_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;
const RETAIN_COMPLETED_JOB_COUNT = 100;
const RETAIN_COMPLETED_JOB_AGE_SECONDS = 24 * 3600;
const RETAIN_FAILED_JOB_COUNT = 500;

const queueConnection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
};

const schedulerQueue = new Queue<FlowJobData>(QUEUE_NAME, {
  connection: queueConnection,
  defaultJobOptions: {
    attempts: MAX_JOB_ATTEMPTS,
    backoff: {
      delay: RETRY_DELAY_MS,
      type: 'exponential',
    },
    removeOnComplete: {
      age: RETAIN_COMPLETED_JOB_AGE_SECONDS,
      count: RETAIN_COMPLETED_JOB_COUNT,
    },
    removeOnFail: {
      count: RETAIN_FAILED_JOB_COUNT,
    },
  },
});

const schedulerQueueEvents = new QueueEvents(QUEUE_NAME, {
  connection: queueConnection,
});

const schedulerWorker = new Worker<FlowJobData>(
  QUEUE_NAME,
  async (job) => {
    logger.info('Processing scheduled flow trigger job', {
      flowId: job.data.flowId,
      jobId: job.id,
      triggerId: job.data.triggerId,
      triggerName: job.data.triggerName,
    });

    const response = await fetch(env.WORKFLOW_TRIGGER_URL, {
      body: JSON.stringify({
        id: job.data.flowId,
        trigger: {
          data: job.data.triggerData,
          id: job.data.triggerId,
          name: job.data.triggerName,
          type: job.data.triggerType,
        },
      }),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
      signal: AbortSignal.timeout(env.SCHEDULER_REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      const errorBody = await response.text();

      throw new Error(
        `Workflow trigger request failed with status ${String(response.status)}: ${errorBody}`,
      );
    }

    const responsePayload: unknown = await response.json();

    logger.info('Scheduled flow trigger job completed', {
      flowId: job.data.flowId,
      jobId: job.id,
      response: responsePayload,
      triggerId: job.data.triggerId,
      triggerName: job.data.triggerName,
    });

    return responsePayload;
  },
  {
    concurrency: env.SCHEDULER_WORKER_CONCURRENCY,
    connection: queueConnection,
  },
);

schedulerWorker.on('completed', (job) => {
  logger.info('Flow trigger job marked complete', {
    jobId: job.id,
  });
});

schedulerWorker.on('failed', (job, error) => {
  logger.error('Flow trigger job failed', {
    error: error.message,
    flowId: job?.data.flowId,
    jobId: job?.id,
    triggerId: job?.data.triggerId,
  });
});

schedulerQueueEvents.on('active', ({ jobId }) => {
  logger.info('Flow trigger job is active', {
    jobId,
  });
});

schedulerQueueEvents.on('waiting', ({ jobId }) => {
  logger.info('Flow trigger job is waiting', {
    jobId,
  });
});

export const upsertScheduledCronTrigger = async (trigger: CronFlowTrigger): Promise<void> => {
  await schedulerQueue.upsertJobScheduler(
    trigger.id,
    {
      pattern: trigger.cronExpression,
    },
    {
      data: {
        flowId: trigger.flowId,
        triggerData: trigger.payload,
        triggerId: trigger.id,
        triggerName: trigger.name,
        triggerType: 'cron',
      },
      name: trigger.name,
    },
  );

  logger.info('Scheduled cron trigger upserted in Redis', {
    cronExpression: trigger.cronExpression,
    flowId: trigger.flowId,
    triggerId: trigger.id,
    triggerName: trigger.name,
  });
};

export const removeScheduledCronTrigger = async (triggerId: string): Promise<void> => {
  const wasRemoved = await schedulerQueue.removeJobScheduler(triggerId);

  logger.info('Removed cron trigger scheduler from Redis', {
    removed: wasRemoved,
    triggerId,
  });
};

export const listScheduledCronTriggerIds = async (): Promise<string[]> => {
  const schedulers = await schedulerQueue.getJobSchedulers(0, -1, true);

  return schedulers.flatMap((scheduler) => {
    const schedulerId = scheduler.id;

    if (schedulerId === undefined || schedulerId === null || schedulerId.length === 0) {
      logger.warn('Scheduler entry without id found; it cannot be reconciled automatically', {
        schedulerKey: scheduler.key,
      });
      return [];
    }

    return [schedulerId];
  });
};

export const closeQueueResources = async (): Promise<void> => {
  logger.info('Closing queue resources');

  await schedulerWorker.close();
  await schedulerQueue.close();
  await schedulerQueueEvents.close();

  logger.info('Queue resources closed');
};
