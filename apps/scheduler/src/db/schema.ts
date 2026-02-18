import { boolean, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';

export const flowTriggerTypeEnum = pgEnum('flow_trigger_type', ['cron', 'manual', 'http', 'event']);

export const flows = pgTable('flows', {
  id: uuid('id').primaryKey(),
});

export const flowTriggers = pgTable('flow_triggers', {
  cronExpression: text('cron_expression'),
  enabled: boolean('enabled').notNull(),
  flowId: uuid('flow_id')
    .references(() => flows.id, { onDelete: 'cascade' })
    .notNull(),
  httpKeyHash: text('http_key_hash'),
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown> | null>(),
  type: flowTriggerTypeEnum('type').notNull(),
});
