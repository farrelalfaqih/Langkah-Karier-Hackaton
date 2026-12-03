import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import type { LearningContent } from '@/features/learning/types'
import { users } from './auth'

export const learningCategories = pgTable('learning_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull().default(100),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('learning_categories_slug_unique').on(table.slug),
  index('learning_categories_active_order_idx').on(table.isActive, table.sortOrder),
])

export const learningCourses = pgTable('learning_courses', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  categoryId: uuid('category_id').references(() => learningCategories.id, { onDelete: 'restrict' }),
  status: text('status').notNull().default('draft'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('learning_courses_slug_unique').on(table.slug),
  index('learning_courses_status_idx').on(table.status, table.updatedAt.desc()),
  index('learning_courses_category_idx').on(table.categoryId),
  check('learning_courses_status_check', sql`${table.status} IN ('draft', 'published', 'archived')`),
])

export const learningCourseVersions = pgTable('learning_course_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  courseId: uuid('course_id').notNull().references(() => learningCourses.id, { onDelete: 'restrict' }),
  versionNumber: integer('version_number').notNull(),
  status: text('status').notNull().default('draft'),
  content: jsonb('content').$type<LearningContent>().notNull().default({ modules: [] }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('learning_course_versions_number_unique').on(table.courseId, table.versionNumber),
  uniqueIndex('learning_course_versions_one_draft').on(table.courseId).where(sql`${table.status} = 'draft'`),
  index('learning_course_versions_published_idx').on(table.courseId, table.status, table.versionNumber.desc()),
  check('learning_course_versions_status_check', sql`${table.status} IN ('draft', 'published')`),
  check('learning_course_versions_number_check', sql`${table.versionNumber} > 0`),
])

export const learningEnrollments = pgTable('learning_enrollments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  courseId: uuid('course_id').notNull().references(() => learningCourses.id, { onDelete: 'restrict' }),
  courseVersionId: uuid('course_version_id').notNull().references(() => learningCourseVersions.id, { onDelete: 'restrict' }),
  status: text('status').notNull().default('active'),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  lastOpenedAt: timestamp('last_opened_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('learning_enrollments_user_course_unique').on(table.userId, table.courseId),
  index('learning_enrollments_course_idx').on(table.courseId),
  check('learning_enrollments_status_check', sql`${table.status} IN ('active', 'completed')`),
])

export const learningLessonProgress = pgTable('learning_lesson_progress', {
  enrollmentId: uuid('enrollment_id').notNull().references(() => learningEnrollments.id, { onDelete: 'cascade' }),
  lessonId: uuid('lesson_id').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.enrollmentId, table.lessonId], name: 'learning_lesson_progress_pk' }),
])

export const learningQuizAttempts = pgTable('learning_quiz_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  enrollmentId: uuid('enrollment_id').notNull().references(() => learningEnrollments.id, { onDelete: 'cascade' }),
  quizId: uuid('quiz_id').notNull(),
  answers: jsonb('answers').$type<Record<string, number>>().notNull(),
  correctCount: integer('correct_count').notNull(),
  totalCount: integer('total_count').notNull(),
  passed: boolean('passed').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('learning_quiz_attempts_enrollment_quiz_idx').on(table.enrollmentId, table.quizId, table.submittedAt.desc()),
])

export const learningMedia = pgTable('learning_media', {
  id: uuid('id').defaultRandom().primaryKey(),
  mime: text('mime').notNull(),
  byteSize: integer('byte_size').notNull(),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  check('learning_media_size_check', sql`${table.byteSize} BETWEEN 1 AND 5242880`),
])
