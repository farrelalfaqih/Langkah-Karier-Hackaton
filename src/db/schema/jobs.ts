import { pgTable, text, uuid, timestamp, jsonb, bigint, index, uniqueIndex, primaryKey, check } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { JobPayload } from '@/features/jobs/contracts/ingest-v2'
import type { ManualJobPayload } from '@/features/jobs/admin'
import { users } from './auth'

export const jobs = pgTable('jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(), company: text('company').notNull(),
  countryCode: text('country_code').notNull(), city: text('city'),
  employmentType: text('employment_type').notNull(), workMode: text('work_mode').notNull(), careerLevel: text('career_level').notNull(),
  payload: jsonb('payload').$type<JobPayload | ManualJobPayload>().notNull(),
  descriptionImagePath: text('description_image_path'),
  descriptionImageMime: text('description_image_mime'),
  descriptionImageAlt: text('description_image_alt'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [index('jobs_created_at_idx').on(table.createdAt), index('jobs_company_idx').on(table.company)])

export const jobIngestNamespaces = pgTable('job_ingest_namespaces', {
  provider: text('provider').notNull(), namespace: text('namespace').notNull(), producerId: text('producer_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [primaryKey({ columns: [table.provider, table.namespace] })])

export const jobSourceIdentityState = pgTable('job_source_identity_state', {
  jobKey: text('job_key').primaryKey(), provider: text('provider').notNull(), namespace: text('namespace').notNull(), externalId: text('external_id').notNull(),
  producerId: text('producer_id').notNull(), revision: bigint('revision', { mode: 'number' }).notNull(), stateHash: text('state_hash').notNull(),
  status: text('status').notNull(), lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }).notNull(),
  jobId: uuid('job_id').references(() => jobs.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('job_identity_source_unique').on(table.provider, table.namespace, table.externalId),
  check('job_identity_revision_check', sql`${table.revision} BETWEEN 1 AND 9007199254740991`),
  check('job_identity_status_check', sql`${table.status} IN ('active', 'closed')`),
])

export const jobSources = pgTable('job_sources', {
  jobKey: text('job_key').primaryKey(), jobId: uuid('job_id').notNull().references(() => jobs.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(), namespace: text('namespace').notNull(), externalId: text('external_id').notNull(),
  status: text('status').notNull(), revision: bigint('revision', { mode: 'number' }).notNull(),
  lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }).notNull(),
  sourceExpiresAt: timestamp('source_expires_at', { withTimezone: true }), expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  policyVersion: text('policy_version').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('job_sources_identity_unique').on(table.provider, table.namespace, table.externalId),
  uniqueIndex('job_sources_job_unique').on(table.jobId),
  index('job_sources_visibility_idx').on(table.status, table.expiresAt),
  check('job_sources_revision_check', sql`${table.revision} BETWEEN 1 AND 9007199254740991`),
  check('job_sources_status_check', sql`${table.status} IN ('active', 'closed')`),
])

export const savedJobs = pgTable('saved_jobs', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  jobId: uuid('job_id').notNull().references(() => jobs.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  primaryKey({ columns: [table.userId, table.jobId] }),
  index('saved_jobs_user_created_idx').on(table.userId, table.createdAt.desc()),
])

export const jobIngestReceipts = pgTable('job_ingest_receipts', {
  producerId: text('producer_id').notNull(), eventId: uuid('event_id').notNull(), jobKey: text('job_key').notNull(),
  eventHash: text('event_hash').notNull(), outcome: text('outcome').notNull(),
  committedAt: timestamp('committed_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [primaryKey({ columns: [table.producerId, table.eventId] }),
  check('job_receipts_outcome_check', sql`${table.outcome} IN ('applied', 'duplicate', 'stale')`),
])
