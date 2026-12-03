import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { users } from './auth'
import { analysisCreditGrants } from './wallet'

export type TryoutOptionContent = {
  id: string
  label: string
  isCorrect: boolean
  scoreValue?: number | null
}

export type TryoutQuestionContent = {
  id: string
  topicSlug?: string
  subtopicSlug?: string | null
  questionType?: 'single_correct' | 'weighted_choice'
  prompt: string
  questionImageId?: string | null
  explanation: string
  explanationImageId?: string | null
  options: TryoutOptionContent[]
}

export type TryoutSectionContent = {
  id: string
  topicSlug?: string
  sectionless?: boolean
  title: string
  description: string
  durationMinutes?: number
  breakDurationMinutes?: number
  questions: TryoutQuestionContent[]
}

export type TryoutScoringProfile = 'standard' | 'skd_cpns'

export type SkdTopicSlug = 'twk' | 'tiu' | 'tkp'

export type SkdPackageType = 'full' | 'topic'

export type TryoutScoringThreshold = {
  topicSlug: string
  passingScore: number
}

export type TryoutScoringConfig = {
  profile: TryoutScoringProfile
  skdPackageType?: SkdPackageType
  skdTopics?: SkdTopicSlug[]
  pointsPerCorrect?: number
  thresholds: TryoutScoringThreshold[]
  totalPassingScore?: number
}

export const tryoutCategories = pgTable('tryout_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_categories_slug_unique').on(table.slug),
  uniqueIndex('tryout_categories_name_unique').on(table.name),
  index('tryout_categories_active_order_idx').on(table.isActive, table.sortOrder),
])

export const tryoutTopics = pgTable('tryout_topics', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_topics_slug_unique').on(table.slug),
  uniqueIndex('tryout_topics_name_unique').on(table.name),
  index('tryout_topics_active_idx').on(table.isActive, table.name),
])

export const tryoutCategoryTopics = pgTable('tryout_category_topics', {
  categoryId: uuid('category_id').notNull().references(() => tryoutCategories.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull().references(() => tryoutTopics.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
}, (table) => [
  primaryKey({ columns: [table.categoryId, table.topicId], name: 'tryout_category_topics_pk' }),
  index('tryout_category_topics_order_idx').on(table.categoryId, table.sortOrder),
])


export const tryoutExams = pgTable('tryout_exams', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  categoryId: uuid('category_id').notNull().references(() => tryoutCategories.id, { onDelete: 'restrict' }),
  accessType: text('access_type').notNull().default('credit_only'),
  creditPrice: integer('credit_price').notNull().default(2),
  discountCreditPrice: integer('discount_credit_price'),
  discountStartsAt: timestamp('discount_starts_at', { withTimezone: true }),
  discountEndsAt: timestamp('discount_ends_at', { withTimezone: true }),
  instructions: text('instructions').notNull(),
  mode: text('mode').notNull().default('practice'),
  simulationOpensAt: timestamp('simulation_opens_at', { withTimezone: true }),
  simulationClosesAt: timestamp('simulation_closes_at', { withTimezone: true }),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  passingScore: integer('passing_score').notNull().default(65),
  attemptLimit: integer('attempt_limit'),
  shuffleQuestions: boolean('shuffle_questions').notNull().default(false),
  content: jsonb('content').$type<TryoutSectionContent[]>().notNull().default([]),
  scoringConfig: jsonb('scoring_config').$type<TryoutScoringConfig | null>(),
  status: text('status').notNull().default('draft'),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_exams_slug_unique').on(table.slug),
  index('tryout_exams_publication_idx').on(table.status, table.publishedAt),
  check('tryout_exams_status_check', sql`${table.status} IN ('draft', 'published')`),
  check('tryout_exams_duration_check', sql`${table.durationMinutes} BETWEEN 1 AND 300`),
  check('tryout_exams_passing_score_check', sql`${table.passingScore} BETWEEN 0 AND 100`),
  check('tryout_exams_attempt_limit_check', sql`${table.attemptLimit} IS NULL OR ${table.attemptLimit} BETWEEN 1 AND 20`),
  check('tryout_exams_access_type_check', sql`${table.accessType} IN ('free', 'premium', 'credit_only')`),
  check('tryout_exams_credit_price_check', sql`${table.creditPrice} BETWEEN 0 AND 100`),
  check('tryout_exams_access_price_check', sql`(${table.accessType} = 'free' AND ${table.creditPrice} = 0) OR (${table.accessType} <> 'free' AND ${table.creditPrice} BETWEEN 1 AND 100)`),
  check('tryout_exams_discount_price_check', sql`${table.discountCreditPrice} IS NULL OR (${table.discountCreditPrice} BETWEEN 0 AND 99 AND ${table.discountCreditPrice} < ${table.creditPrice})`),
  check('tryout_exams_discount_window_check', sql`(${table.discountCreditPrice} IS NULL AND ${table.discountStartsAt} IS NULL AND ${table.discountEndsAt} IS NULL) OR (${table.discountCreditPrice} IS NOT NULL AND ${table.discountStartsAt} IS NOT NULL AND ${table.discountEndsAt} IS NOT NULL AND ${table.discountEndsAt} > ${table.discountStartsAt})`),
  check('tryout_exams_mode_check', sql`${table.mode} IN ('practice', 'simulation')`),
  check('tryout_exams_simulation_window_check', sql`${table.mode} = 'practice' OR (${table.simulationOpensAt} IS NOT NULL AND ${table.simulationClosesAt} IS NOT NULL AND ${table.simulationClosesAt} > ${table.simulationOpensAt})`),
])

export const tryoutQuestions = pgTable('tryout_questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  topicId: uuid('topic_id').notNull().references(() => tryoutTopics.id, { onDelete: 'restrict' }),
  questionType: text('question_type').notNull().default('single_correct'),
  subtopicSlug: text('subtopic_slug'),
  prompt: text('prompt').notNull(),
  questionImageId: uuid('question_image_id'),
  explanation: text('explanation').notNull(),
  explanationImageId: uuid('explanation_image_id'),
  status: text('status').notNull().default('active'),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('tryout_questions_topic_status_idx').on(table.topicId, table.status),
  index('tryout_questions_question_image_idx')
    .on(table.questionImageId)
    .where(sql`${table.questionImageId} IS NOT NULL`),
  index('tryout_questions_explanation_image_idx')
    .on(table.explanationImageId)
    .where(sql`${table.explanationImageId} IS NOT NULL`),
  check('tryout_questions_type_check', sql`${table.questionType} IN ('single_correct', 'weighted_choice')`),
  check('tryout_questions_status_check', sql`${table.status} IN ('active', 'archived')`),
])

export const tryoutQuestionOptions = pgTable('tryout_question_options', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => tryoutQuestions.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  position: integer('position').notNull(),
  isCorrect: boolean('is_correct').notNull().default(false),
  scoreValue: integer('score_value'),
}, (table) => [
  uniqueIndex('tryout_question_options_position_unique').on(table.questionId, table.position),
  index('tryout_question_options_question_idx').on(table.questionId),
  check('tryout_question_options_position_check', sql`${table.position} >= 0`),
  check('tryout_question_options_score_check', sql`${table.scoreValue} IS NULL OR ${table.scoreValue} BETWEEN 0 AND 100`),
])

export const tryoutExamSections = pgTable('tryout_exam_sections', {
  id: uuid('id').defaultRandom().primaryKey(),
  examId: uuid('exam_id').notNull().references(() => tryoutExams.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  durationMinutes: integer('duration_minutes').notNull().default(30),
  breakDurationMinutes: integer('break_duration_minutes').notNull().default(0),
  position: integer('position').notNull(),
}, (table) => [
  uniqueIndex('tryout_exam_sections_position_unique').on(table.examId, table.position),
  index('tryout_exam_sections_exam_idx').on(table.examId),
  check('tryout_exam_sections_duration_check', sql`${table.durationMinutes} BETWEEN 1 AND 300`),
  check('tryout_exam_sections_break_duration_check', sql`${table.breakDurationMinutes} BETWEEN 0 AND 30`),
])

export const tryoutExamQuestions = pgTable('tryout_exam_questions', {
  examId: uuid('exam_id').notNull().references(() => tryoutExams.id, { onDelete: 'cascade' }),
  sectionId: uuid('section_id').notNull().references(() => tryoutExamSections.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => tryoutQuestions.id, { onDelete: 'restrict' }),
  position: integer('position').notNull(),
  weight: integer('weight').notNull().default(1),
}, (table) => [
  primaryKey({ columns: [table.examId, table.questionId], name: 'tryout_exam_questions_pk' }),
  uniqueIndex('tryout_exam_questions_section_position_unique').on(table.sectionId, table.position),
  index('tryout_exam_questions_question_idx').on(table.questionId),
  check('tryout_exam_questions_weight_check', sql`${table.weight} BETWEEN 1 AND 100`),
])

export const tryoutModuleAccess = pgTable('tryout_module_access', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  examId: uuid('exam_id').notNull().references(() => tryoutExams.id, { onDelete: 'restrict' }),
  creditQuantity: integer('credit_quantity').notNull().default(2),
  listCreditQuantity: integer('list_credit_quantity').notNull().default(2),
  priceSource: text('price_source').notNull().default('regular'),
  accessExpiresAt: timestamp('access_expires_at', { withTimezone: true }),
  attemptLimit: integer('attempt_limit'),
  unlockedAt: timestamp('unlocked_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_module_access_user_exam_unique').on(table.userId, table.examId),
  index('tryout_module_access_user_unlocked_idx').on(table.userId, table.unlockedAt.desc()),
  index('tryout_module_access_user_expiry_idx').on(table.userId, table.accessExpiresAt),
  check('tryout_module_access_credit_check', sql`${table.creditQuantity} BETWEEN 0 AND 100`),
  check('tryout_module_access_list_credit_check', sql`${table.listCreditQuantity} BETWEEN 0 AND 100`),
  check('tryout_module_access_price_source_check', sql`${table.priceSource} IN ('free', 'regular', 'promotion', 'langkah_go')`),
  check('tryout_module_access_expiry_check', sql`(${table.priceSource} = 'langkah_go' AND ${table.accessExpiresAt} IS NOT NULL) OR (${table.priceSource} <> 'langkah_go' AND ${table.accessExpiresAt} IS NULL)`),
  check('tryout_module_access_attempt_limit_check', sql`${table.attemptLimit} IS NULL OR ${table.attemptLimit} BETWEEN 1 AND 20`),
])

export const tryoutAttempts = pgTable('tryout_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  accessId: uuid('access_id').notNull().references(() => tryoutModuleAccess.id, { onDelete: 'restrict' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  examId: uuid('exam_id').notNull().references(() => tryoutExams.id, { onDelete: 'restrict' }),
  attemptNumber: integer('attempt_number').notNull(),
  status: text('status').notNull().default('in_progress'),
  phase: text('phase').notNull().default('section'),
  currentSectionIndex: integer('current_section_index').notNull().default(0),
  currentQuestionIndex: integer('current_question_index').notNull().default(0),
  contentSnapshot: jsonb('content_snapshot').$type<TryoutSectionContent[]>().notNull(),
  scoringConfig: jsonb('scoring_config').$type<TryoutScoringConfig | null>(),
  passingScore: integer('passing_score').notNull(),
  isRanked: boolean('is_ranked').notNull().default(false),
  answers: jsonb('answers').$type<Record<string, string>>().notNull().default({}),
  result: jsonb('result').$type<Record<string, unknown>>(),
  phaseEndsAt: timestamp('phase_ends_at', { withTimezone: true }).notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_attempts_access_number_unique').on(table.accessId, table.attemptNumber),
  uniqueIndex('tryout_attempts_ranked_once').on(table.examId, table.userId).where(sql`${table.isRanked}`),
  index('tryout_attempts_user_updated_idx').on(table.userId, table.updatedAt.desc()),
  index('tryout_attempts_access_status_idx').on(table.accessId, table.status),
  check('tryout_attempts_number_check', sql`${table.attemptNumber} >= 1`),
  check('tryout_attempts_status_check', sql`${table.status} IN ('in_progress', 'completed')`),
  check('tryout_attempts_phase_check', sql`${table.phase} IN ('section', 'break', 'completed')`),
  check('tryout_attempts_section_index_check', sql`${table.currentSectionIndex} >= 0`),
  check('tryout_attempts_question_index_check', sql`${table.currentQuestionIndex} >= 0`),
  check('tryout_attempts_passing_score_check', sql`${table.passingScore} BETWEEN 0 AND 100`),
])

export const tryoutCreditUsages = pgTable('tryout_credit_usages', {
  id: uuid('id').defaultRandom().primaryKey(),
  accessId: uuid('access_id').notNull().references(() => tryoutModuleAccess.id, { onDelete: 'restrict' }),
  creditGrantId: uuid('credit_grant_id').notNull().references(() => analysisCreditGrants.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex('tryout_credit_usages_access_grant_unique').on(table.accessId, table.creditGrantId),
  index('tryout_credit_usages_grant_idx').on(table.creditGrantId),
  check('tryout_credit_usages_quantity_check', sql`${table.quantity} > 0`),
])
