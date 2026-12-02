import {
  pgTable,
  uuid,
  text,
  timestamp,
  date,
  boolean,
  integer,
  jsonb,
  index,
  uniqueIndex,
  primaryKey,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

import { users } from './auth'

export const todos = pgTable(
  'todos',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    // 'manual' | 'analysis' | 'resume' | 'tryout' | 'application'
    source: text('source').notNull().default('manual'),

    // 'manual' | 'onboarding' | 'import_analysis' | 'fix_cv_bullet' | 'complete_cv' | 'tryout_weekly' | 'review_tryout' | 'follow_up'
    kind: text('kind').notNull().default('manual'),

    // Kunci idempoten per user untuk tugas otomatis agar tidak dobel dan riwayat tersimpan.
    dedupeKey: text('dedupe_key'),

    // analysisId / resumeId / attemptId / applicationId untuk tugas otomatis; null untuk manual.
    sourceId: uuid('source_id'),

    title: text('title').notNull(),

    // Tautan dalam aplikasi untuk tugas otomatis.
    href: text('href'),

    // Deadline opsional (khusus tugas manual), format YYYY-MM-DD.
    dueAt: date('due_at'),

    // Flag sederhana "penting" — mengambang ke atas daftar.
    priority: boolean('priority').notNull().default(false),

    // 'open' | 'done' | 'stale'
    status: text('status').notNull().default('open'),

    skippedUntil: timestamp('skipped_until', { withTimezone: true }),

    meta: jsonb('meta').$type<Record<string, unknown>>(),

    doneAt: timestamp('done_at', { withTimezone: true }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    }).defaultNow().notNull(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index('todos_user_id_idx').on(table.userId),
    sourceIdx: index('todos_source_idx').on(table.source),
    userStatusIdx: index('todos_user_status_idx').on(table.userId, table.status),
    userDedupeKeyUniqueIdx: uniqueIndex('todos_user_dedupe_key_unique_idx')
      .on(table.userId, table.dedupeKey)
      .where(sql`${table.dedupeKey} IS NOT NULL`),
  }),
)

/**
 * Hari aktif pengguna berdasarkan aksi nyata lintas fitur (zona WIB Asia/Jakarta).
 * Satu baris per (user, tanggal WIB, sumber aksi) untuk perhitungan streak yang akurat.
 */
export const userActivityDays = pgTable(
  'user_activity_days',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    // Kunci hari WIB format YYYY-MM-DD.
    day: date('day').notNull(),

    // 'tryout' | 'analysis' | 'resume' | 'application' | 'review' | 'legacy_todo'
    source: text('source').notNull(),

    firstAt: timestamp('first_at', {
      withTimezone: true,
    }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({
      columns: [table.userId, table.day, table.source],
      name: 'user_activity_days_pk',
    }),
    userDayIdx: index('user_activity_days_user_day_idx').on(
      table.userId,
      table.day.desc(),
    ),
  }),
)

/**
 * Histori ringkas penyelesaian tugas per hari (zona Asia/Bangkok). Baris
 * todos selesai dibersihkan dalam 24 jam, jadi tabel inilah sumber tracking
 * lintas hari (streak, rekap 7 hari). Tidak berisi isi tugas — hanya jumlah.
 */
export const todoCompletionDays = pgTable(
  'todo_completion_days',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    // Kunci hari format YYYY-MM-DD.
    day: date('day').notNull(),

    completions: integer('completions').notNull().default(0),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    }).defaultNow().notNull(),
  },
  (table) => ({
    dayKey: primaryKey({ columns: [table.userId, table.day] }),
  }),
)
