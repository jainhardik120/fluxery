import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { user } from './auth-schema';

import type { TriggerId, WorkflowId } from '@hardik-jain/workflow-editor-core';

export const flows = pgTable('flows', {
  id: uuid('id').defaultRandom().primaryKey().$type<WorkflowId>(),
  userId: text('user_id')
    .references(() => user.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
  title: text('title').notNull(),
});

export const flowTriggerTypeEnum = pgEnum('flow_trigger_type', ['cron', 'manual', 'http', 'event']);

export const flowTriggers = pgTable(
  'flow_triggers',
  {
    id: text('id').primaryKey().$type<TriggerId>(),
    flowId: uuid('flow_id')
      .references(() => flows.id, { onDelete: 'cascade' })
      .notNull()
      .$type<WorkflowId>(),
    type: flowTriggerTypeEnum('type').notNull(),
    name: text('name').notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    cronExpression: text('cron_expression'),
    eventName: text('event_name'),
    httpKeyHash: text('http_key_hash'),
    payloadSchema: jsonb('payload_schema').$type<Record<string, unknown> | null>(),
    payload: jsonb('payload').$type<Record<string, unknown> | null>(),
    eventFilter: jsonb('event_filter').$type<Record<string, unknown> | null>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index('flow_triggers_flow_id_idx').on(table.flowId),
    index('flow_triggers_type_idx').on(table.type),
    index('flow_triggers_enabled_idx').on(table.enabled),
    index('flow_triggers_event_name_idx').on(table.eventName),
    index('flow_triggers_http_key_hash_idx').on(table.httpKeyHash),
    uniqueIndex('flow_triggers_http_key_hash_unique').on(table.httpKeyHash),
  ],
);
