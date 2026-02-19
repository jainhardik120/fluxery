import createPostgresSubscriber from 'pg-listen';
import { z } from 'zod';

import { env } from './env';
import logger from './logger';
import { removeScheduledCronTrigger, upsertScheduledCronTrigger } from './queue';

import type { FlowTriggerNotification } from './types';

const flowTriggerNotificationSchema = z.object({
  cronExpression: z.string().nullable().optional(),
  enabled: z.boolean().optional(),
  flowId: z.uuid().optional(),
  id: z.string().min(1),
  name: z.string().optional(),
  operation: z.enum(['INSERT', 'UPDATE', 'DELETE']),
  payload: z.record(z.string(), z.unknown()).nullable().optional(),
  type: z.enum(['cron', 'manual', 'http', 'event']).optional(),
});

const shouldScheduleCronTrigger = (notification: FlowTriggerNotification): boolean => {
  if (notification.operation === 'DELETE') {
    return false;
  }

  if (notification.type !== 'cron') {
    return false;
  }

  if (notification.enabled !== true) {
    return false;
  }

  if (notification.cronExpression === undefined || notification.cronExpression === null) {
    return false;
  }

  if (notification.flowId === undefined) {
    return false;
  }

  return notification.cronExpression.trim().length > 0;
};

export const startDatabaseListener = async () => {
  const subscriber = createPostgresSubscriber({
    connectionString: env.DATABASE_URL,
  });

  subscriber.events.on('error', (error) => {
    logger.error('Database listener error', {
      error: error.message,
      stack: error.stack,
    });
  });

  subscriber.events.on('reconnect', () => {
    logger.info('Database listener reconnected');
  });

  await subscriber.connect();
  await subscriber.listenTo(env.FLOW_TRIGGER_CHANNEL);

  logger.info('Database listener connected', {
    channel: env.FLOW_TRIGGER_CHANNEL,
  });

  subscriber.notifications.on(env.FLOW_TRIGGER_CHANNEL, async (payload: unknown) => {
    const parsedPayload = flowTriggerNotificationSchema.safeParse(payload);

    if (!parsedPayload.success) {
      logger.warn('Invalid trigger notification payload ignored', {
        channel: env.FLOW_TRIGGER_CHANNEL,
        payload,
      });
      return;
    }

    const notification = parsedPayload.data;

    logger.info('Trigger change notification received', {
      channel: env.FLOW_TRIGGER_CHANNEL,
      operation: notification.operation,
      triggerId: notification.id,
      triggerType: notification.type,
    });

    await removeScheduledCronTrigger(notification.id);

    if (!shouldScheduleCronTrigger(notification)) {
      logger.info('Trigger is not an active cron trigger, scheduler removed/kept removed', {
        triggerId: notification.id,
      });
      return;
    }

    const { flowId } = notification;
    const { cronExpression } = notification;

    if (flowId === undefined || cronExpression === undefined || cronExpression === null) {
      logger.warn('Cron trigger notification missing flowId or cronExpression', {
        triggerId: notification.id,
      });
      return;
    }

    await upsertScheduledCronTrigger({
      cronExpression: cronExpression.trim(),
      flowId,
      id: notification.id,
      name: notification.name ?? `cron trigger ${notification.id}`,
      payload: notification.payload ?? null,
    });
  });

  return subscriber;
};
