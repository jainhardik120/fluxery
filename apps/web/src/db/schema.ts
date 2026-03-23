import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { user } from './auth-schema';

import type { $brand } from 'zod';

type Brand<T, B extends string> = T & $brand<B>;

export type WorkflowId = Brand<string, 'workflowId'>;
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

export const flowExtraData = pgTable('flow_extra_data', {
  id: uuid('id').defaultRandom().primaryKey(),
  flowId: uuid('flow_id')
    .references(() => flows.id, { onDelete: 'cascade' })
    .notNull()
    .$type<WorkflowId>(),
  nodeId: uuid('node_id').notNull(),
  data: jsonb('data').$type<Record<string, unknown> | null>().notNull(),
});
