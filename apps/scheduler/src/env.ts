import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEFAULT_REDIS_HOST = 'localhost';
const DEFAULT_REDIS_PORT = 6379;
const DEFAULT_WORKFLOW_TRIGGER_URL = 'http://localhost:3000/api/workflow';
const DEFAULT_FLOW_TRIGGER_CHANNEL = 'flow_trigger_changes';
const DEFAULT_RECONCILE_INTERVAL_MS = 60000;
const DEFAULT_WORKER_CONCURRENCY = 5;
const DEFAULT_REQUEST_TIMEOUT_MS = 10000;
const DEFAULT_LOG_LEVEL = 'info';
const DEFAULT_NODE_ENV = 'development';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  FLOW_TRIGGER_CHANNEL: z.string().default(DEFAULT_FLOW_TRIGGER_CHANNEL),
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'])
    .default(DEFAULT_LOG_LEVEL),
  NODE_ENV: z.enum(['development', 'test', 'production']).default(DEFAULT_NODE_ENV),
  REDIS_HOST: z.string().default(DEFAULT_REDIS_HOST),
  REDIS_PORT: z.coerce.number().int().positive().default(DEFAULT_REDIS_PORT),
  SCHEDULER_RECONCILE_INTERVAL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_RECONCILE_INTERVAL_MS),
  SCHEDULER_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_REQUEST_TIMEOUT_MS),
  SCHEDULER_WORKER_CONCURRENCY: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_WORKER_CONCURRENCY),
  WORKFLOW_TRIGGER_URL: z.url().default(DEFAULT_WORKFLOW_TRIGGER_URL),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');

  throw new Error(`Invalid scheduler environment configuration: ${issues}`);
}

export const env = parsedEnv.data;
