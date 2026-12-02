import { sql } from 'drizzle-orm'
import { check, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { users } from './auth'

export const blogArticles = pgTable('blog_articles', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  content: text('content').notNull(),
  status: text('status').notNull().default('draft'),
  authorName: text('author_name').notNull().default('Tim Langkah Karier'),
  coverImagePath: text('cover_image_path'),
  coverImageMime: text('cover_image_mime'),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('blog_articles_slug_unique').on(table.slug),
  index('blog_articles_publication_idx').on(table.status, table.publishedAt),
  check('blog_articles_status_check', sql`${table.status} IN ('draft', 'published')`),
])
