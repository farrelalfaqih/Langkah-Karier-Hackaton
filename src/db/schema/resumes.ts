import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  bigint,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

import { users } from './auth'
import { analyses } from './analyses'

export const resumes = pgTable(
  'resumes',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    sourceAnalysisId: uuid('source_analysis_id').references(
      (): AnyPgColumn => analyses.id,
      { onDelete: 'set null' },
    ),

    title: text('title').notNull(),

    templateKey: text('template_key'),

    editorStep: integer('editor_step')
      .notNull()
      .default(1),

    isPrimary: boolean('is_primary')
      .notNull()
      .default(false),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    deletedAt: timestamp('deleted_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    userUpdatedIdx: index('resumes_user_updated_idx').on(
      table.userId,
      table.updatedAt.desc(),
    ),

    sourceAnalysisIdx: index('resumes_source_analysis_idx').on(
      table.sourceAnalysisId,
    ),

    onePrimaryPerUserIdx: uniqueIndex(
      'resumes_one_primary_per_user_idx',
    )
      .on(table.userId)
      .where(
        sql`${table.isPrimary} = true AND ${table.deletedAt} IS NULL`,
      ),
  }),
)

export const resumeVersions = pgTable(
  'resume_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    resumeId: uuid('resume_id')
      .notNull()
      .references(() => resumes.id, { onDelete: 'cascade' }),

    versionNumber: integer('version_number').notNull(),

    sourceType: text('source_type').notNull(),

    schemaVersion: integer('schema_version')
      .notNull()
      .default(1),

    content: jsonb('content'),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    resumeVersionUnique: uniqueIndex(
      'resume_versions_resume_version_unique',
    ).on(
      table.resumeId,
      table.versionNumber,
    ),
  }),
)

export const resumeDocuments = pgTable(
  'resume_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    resumeVersionId: uuid('resume_version_id')
      .notNull()
      .references(() => resumeVersions.id, {
        onDelete: 'cascade',
      }),

    documentType: text('document_type').notNull(),

    originalFilename: text('original_filename'),

    storagePath: text('storage_path').notNull(),

    mimeType: text('mime_type').notNull(),

    sizeBytes: bigint('size_bytes', {
      mode: 'number',
    }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    versionCreatedIdx: index(
      'resume_documents_version_created_idx',
    ).on(
      table.resumeVersionId,
      table.createdAt.desc(),
    ),
  }),
)
