import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { PushSchedule } from '../push-types'

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  timezone: text('timezone').notNull().default('UTC'),
  schedule: jsonb('schedule').$type<PushSchedule>().notNull(),
  enabled: boolean('enabled').notNull().default(true),
  lastSent: jsonb('last_sent').$type<Record<string, true>>().notNull().default({}),
  // The durable reminder loop for this subscription. `generation` is bumped
  // before a new loop starts so a superseded loop exits at its next wake.
  generation: integer('generation').notNull().default(0),
  runId: text('run_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cronRuns = pgTable('cron_runs', {
  id: integer('id').primaryKey(),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }).notNull().defaultNow(),
})
