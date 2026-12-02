import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { users } from './auth'
import { resumeDocuments } from './resumes'

export const analyses = pgTable(
  'analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),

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

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    resumeDocumentId: uuid('resume_document_id').references(
      () => resumeDocuments.id,
      {
        onDelete: 'set null',
      },
    ),

    accessMethod: text('access_method')
      .notNull()
      .default('credit'),

    ipAddress: text('ip_address'),

    candidateName: text('candidate_name'),

    targetRole: text('target_role').notNull(),

    careerLevel: text('career_level').notNull(),

    jobDescription: text('job_description'),

    cvFilename: text('cv_filename'),

    cvStoragePath: text('cv_storage_path'),

    cvText: text('cv_text'),

    completedAt: timestamp('completed_at', {
      withTimezone: true,
    }),

    cvFilePurgedAt: timestamp('cv_file_purged_at', {
      withTimezone: true,
    }),

    sharePlatform: text('share_platform'),

    shareUrl: text('share_url'),

    shareProofPath: text('share_proof_path'),

    shareStatus: text('share_status'),

    shareSubmittedAt: timestamp('share_submitted_at', {
      withTimezone: true,
    }),

    shareReviewedAt: timestamp('share_reviewed_at', {
      withTimezone: true,
    }),

    shareReviewedBy: uuid('share_reviewed_by').references(
      () => users.id,
      {
        onDelete: 'set null',
      },
    ),

    shareRejectionReason: text('share_rejection_reason'),

    shareApprovedAt: timestamp('share_approved_at', {
      withTimezone: true,
    }),

    status: text('status')
      .notNull()
      .default('queued'),

    pipelineState: jsonb('pipeline_state'),

    result: jsonb('result'),

    errorMessage: text('error_message'),

    // Versi rubrik/taksonomi/model/prompt saat analisis dibuat.
    // NULL berarti era pra-versioning (rubrik v3 dengan STAR).
    rubricVersion: text('rubric_version'),

    taxonomyVersion: text('taxonomy_version'),

    modelVersion: text('model_version'),

    promptVersion: text('prompt_version'),
  },
  (table) => ({
    userCreatedIdx: index('analyses_user_created_idx').on(
      table.userId,
      table.createdAt.desc(),
    ),

    resumeDocumentIdx: index(
      'analyses_resume_document_idx',
    ).on(table.resumeDocumentId),

    activePerUserIdx: uniqueIndex(
      'analyses_one_active_per_user_idx',
    )
      .on(table.userId)
      .where(
        sql`${table.status} IN (
          'awaiting_share',
          'queued',
          'processing'
        )`,
      ),

    cvFileRetentionIdx: index('analyses_cv_file_retention_idx')
      .on(table.completedAt)
      .where(
        sql`${table.status} = 'completed' AND ${table.cvStoragePath} IS NOT NULL AND ${table.deletedAt} IS NULL`,
      ),

    accessMethodCheck: check(
      'analyses_access_method_check',
      sql`${table.accessMethod} IN (
        'share',
        'credit'
      )`,
    ),

    shareStatusCheck: check(
      'analyses_share_status_check',
      sql`${table.shareStatus} IS NULL
        OR ${table.shareStatus} IN (
        'not_required',
        'awaiting_proof',
        'pending_review',
          'approved',
          'rejected'
        )`,
    ),

    statusCheck: check(
      'analyses_status_check',
      sql`${table.status} IN (
        'awaiting_share',
        'queued',
        'processing',
        'completed',
        'failed',
        'cancelled'
      )`,
    ),
  }),
)

/**
 * Cache saran perbaikan (FASE 2A) — AMAN-PDP: HANYA struktur
 * (pattern_id + slot yang lolos layar PII). Tidak ada isi CV, nama,
 * atau organisasi; identitas entri hanya berupa SHA256 di cache_key.
 * Baris kedaluwarsa dievict berkala (saat laporan selesai dibuat).
 */
export const suggestionCache = pgTable(
  'suggestion_cache',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    cacheKey: text('cache_key').notNull(),

    patternId: text('pattern_id').notNull(),

    // { metricType, objek, aksi, hasil } — slot non-PII.
    payload: jsonb('payload').notNull(),

    promptVersion: text('prompt_version').notNull(),

    modelVersion: text('model_version').notNull(),

    language: text('language').notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),
  },
  (table) => ({
    cacheKeyIdx: uniqueIndex('suggestion_cache_key_idx').on(table.cacheKey),

    expiresIdx: index('suggestion_cache_expires_idx').on(table.expiresAt),
  }),
)
