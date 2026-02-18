import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { flowTriggers, flows } from './schema';

import { env } from '../env';
import logger from '../logger';

const MAX_POOL_CONNECTIONS = 20;
const POOL_IDLE_TIMEOUT_MS = 30000;
const POOL_CONNECTION_TIMEOUT_MS = 2000;

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
  idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
  max: MAX_POOL_CONNECTIONS,
});

pool.on('error', (error) => {
  logger.error('Unexpected error on idle PostgreSQL client', {
    error: error.message,
    stack: error.stack,
  });
});

export const db = drizzle({
  client: pool,
  schema: {
    flowTriggers,
    flows,
  },
});

export const closeDatabase = async () => {
  await pool.end();
};
