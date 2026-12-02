import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
} from 'drizzle-orm/pg-core'

import { users } from './auth'
import { resumeDocuments } from './resumes'

export const jobApplications = pgTable(
  'job_applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    resumeDocumentId: uuid('resume_document_id').references(
      () => resumeDocuments.id,
      {
        onDelete: 'set null',
      },
    ),

    companyName: text('company_name').notNull(),

    roleTitle: text('role_title').notNull(),

    roleDescription: text('role_description'),

    jobUrl: text('job_url'),

    source: text('source'),

    appliedAt: timestamp('applied_at', {
      withTimezone: true,
    }),

    stage: text('stage').notNull(),

    outcome: text('outcome').notNull(),

    notes: text('notes'),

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

    archivedAt: timestamp('archived_at', {
      withTimezone: true,
    }),
  },
  (table) => ({
    userCreatedIdx: index(
      'job_applications_user_created_idx',
    ).on(
      table.userId,
      table.createdAt.desc(),
    ),

    userStageIdx: index(
      'job_applications_user_stage_idx',
    ).on(
      table.userId,
      table.stage,
    ),

    userOutcomeIdx: index(
      'job_applications_user_outcome_idx',
    ).on(
      table.userId,
      table.outcome,
    ),
  }),
)

export const applicationEvents = pgTable(
  'application_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    applicationId: uuid('application_id')
      .notNull()
      .references(() => jobApplications.id, {
        onDelete: 'cascade',
      }),

    eventType: text('event_type').notNull(),

    fromStage: text('from_stage'),

    toStage: text('to_stage'),

    fromOutcome: text('from_outcome'),

    toOutcome: text('to_outcome'),

    note: text('note'),

    occurredAt: timestamp('occurred_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    applicationOccurredIdx: index(
      'application_events_application_occurred_idx',
    ).on(
      table.applicationId,
      table.occurredAt.desc(),
    ),
  }),
)
