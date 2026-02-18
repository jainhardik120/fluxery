# Scheduler Service

Background service that schedules and triggers flow runs based on trigger rows stored in Postgres.

## Responsibilities

- Load active cron triggers from the database and register BullMQ job schedulers.
- Listen to Postgres notifications for trigger changes and update schedulers in near real-time.
- Trigger the existing workflow API endpoint (`POST /api/workflow`) when jobs execute.

## Required DB objects

This service expects:

- `flow_triggers` table with trigger types (`cron`, `manual`, `http`, `event`)
- `flow_trigger_changes` notification trigger on `flow_triggers`

These are created by the Drizzle migrations in `apps/web/drizzle`.

## Environment

See `.env.example` for all variables.

## Run

```bash
pnpm --filter scheduler dev
```

## Build & Start

```bash
pnpm --filter scheduler build
pnpm --filter scheduler start
```
