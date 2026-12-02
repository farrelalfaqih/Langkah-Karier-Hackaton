import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { users } from './auth'

export const trainingPrograms = pgTable('training_programs', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  providerName: text('provider_name').notNull(),
  category: text('category').notNull(),
  deliveryMode: text('delivery_mode').notNull(),
  city: text('city'),
  locationText: text('location_text'),
  level: text('level').notNull().default('all'),
  durationText: text('duration_text').notNull(),
  feeType: text('fee_type').notNull().default('free'),
  priceAmount: integer('price_amount'),
  certificateAvailable: boolean('certificate_available').notNull().default(false),
  topics: jsonb('topics').$type<string[]>().notNull().default([]),
  description: text('description').notNull(),
  registrationUrl: text('registration_url').notNull(),
  startAt: timestamp('start_at', { withTimezone: true }),
  registrationDeadline: timestamp('registration_deadline', { withTimezone: true }).notNull(),
  status: text('status').notNull().default('draft'),
  imagePath: text('image_path'),
  imageMime: text('image_mime'),
  imageAlt: text('image_alt'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('training_programs_slug_unique').on(table.slug),
  index('training_programs_publication_idx').on(table.status, table.registrationDeadline),
  index('training_programs_category_mode_idx').on(table.category, table.deliveryMode),
  check('training_programs_category_check', sql`${table.category} IN ('technology', 'business', 'career', 'language', 'design', 'other')`),
  check('training_programs_delivery_mode_check', sql`${table.deliveryMode} IN ('online', 'offline', 'hybrid')`),
  check('training_programs_level_check', sql`${table.level} IN ('all', 'beginner', 'intermediate', 'advanced')`),
  check('training_programs_fee_type_check', sql`${table.feeType} IN ('free', 'paid')`),
  check('training_programs_price_check', sql`(${table.feeType} = 'free' AND ${table.priceAmount} IS NULL) OR (${table.feeType} = 'paid' AND ${table.priceAmount} IS NOT NULL AND ${table.priceAmount} BETWEEN 1 AND 100000000)`),
  check('training_programs_status_check', sql`${table.status} IN ('draft', 'published')`),
])
