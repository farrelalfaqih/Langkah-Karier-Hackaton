import { and, desc, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import {
  applicationEvents,
  jobApplications,
} from '@/db/schema/job-applications'
import {
  resumeDocuments,
  resumes,
  resumeVersions,
} from '@/db/schema/resumes'
import type {
  CreateJobApplicationInput,
  UpdateJobApplicationInput,
} from '@/features/job-applications/schemas/job-application.schema'
import {
  invalidateFocusSyncCache,
  markSmartTodosDoneBySource,
  safeRecordActivity,
} from '@/features/todos/services/todo.service'

const RESPONSE_STAGES = new Set([
  'screening',
  'assessment',
  'interview',
  'offer',
])

const RESPONSE_OUTCOMES = new Set([
  'rejected',
  'accepted',
])

function indicatesCompanyResponse(
  stage: string | null | undefined,
  outcome: string | null | undefined,
) {
  return (
    (stage ? RESPONSE_STAGES.has(stage) : false) ||
    (outcome ? RESPONSE_OUTCOMES.has(outcome) : false)
  )
}

export async function listJobApplications(
  userId: string,
) {
  return db
    .select()
    .from(jobApplications)
    .where(
      and(
        eq(jobApplications.userId, userId),
        isNull(jobApplications.archivedAt),
      ),
    )
    .orderBy(desc(jobApplications.updatedAt))
}

export async function listUserResumeDocuments(
  userId: string,
) {
  return db
    .select({
      id: resumeDocuments.id,
      filename: resumeDocuments.originalFilename,
      title: resumes.title,
      versionNumber: resumeVersions.versionNumber,
      createdAt: resumeDocuments.createdAt,
    })
    .from(resumeDocuments)
    .innerJoin(
      resumeVersions,
      eq(
        resumeDocuments.resumeVersionId,
        resumeVersions.id,
      ),
    )
    .innerJoin(
      resumes,
      eq(
        resumeVersions.resumeId,
        resumes.id,
      ),
    )
    .where(
      and(
        eq(resumes.userId, userId),
        isNull(resumes.deletedAt),
      ),
    )
    .orderBy(desc(resumeDocuments.createdAt))
}

async function userOwnsResumeDocument(
  userId: string,
  resumeDocumentId: string,
) {
  const [document] = await db
    .select({
      id: resumeDocuments.id,
    })
    .from(resumeDocuments)
    .innerJoin(
      resumeVersions,
      eq(
        resumeDocuments.resumeVersionId,
        resumeVersions.id,
      ),
    )
    .innerJoin(
      resumes,
      eq(
        resumeVersions.resumeId,
        resumes.id,
      ),
    )
    .where(
      and(
        eq(
          resumeDocuments.id,
          resumeDocumentId,
        ),
        eq(
          resumes.userId,
          userId,
        ),
        isNull(resumes.deletedAt),
      ),
    )
    .limit(1)

  return Boolean(document)
}

function asDate(
  value: string | null | undefined,
) {
  return value ? new Date(value) : null
}

export async function createJobApplication(
  userId: string,
  input: CreateJobApplicationInput,
) {
  if (
    input.resumeDocumentId &&
    !(await userOwnsResumeDocument(
      userId,
      input.resumeDocumentId,
    ))
  ) {
    throw new Error(
      'RESUME_DOCUMENT_NOT_FOUND',
    )
  }

  const application = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(jobApplications)
      .values({
        userId,

        resumeDocumentId:
          input.resumeDocumentId ?? null,

        companyName:
          input.companyName,

        roleTitle:
          input.roleTitle,

        roleDescription:
          input.roleDescription ?? null,

        jobUrl:
          input.jobUrl ?? null,

        source:
          input.source ?? null,

        appliedAt:
          asDate(input.appliedAt),

        stage:
          input.stage,

        outcome:
          input.outcome,

        notes:
          input.notes ?? null,
      })
      .returning()

    if (!created) {
      throw new Error(
        'JOB_APPLICATION_CREATE_FAILED',
      )
    }

    const events: Array<
      typeof applicationEvents.$inferInsert
    > = [
      {
        applicationId: created.id,
        eventType: 'created',
        toStage: created.stage,
        toOutcome: created.outcome,
        note:
          'Lamaran ditambahkan ke tracker.',
        occurredAt: created.createdAt,
      },
    ]

    if (
      indicatesCompanyResponse(
        created.stage,
        created.outcome,
      )
    ) {
      events.push({
        applicationId: created.id,
        eventType: 'response_received',
        note:
          'Respons pertama dari perusahaan dicatat otomatis.',
        occurredAt: created.createdAt,
      })
    }

    await tx
      .insert(applicationEvents)
      .values(events)

    return created
  })

  await safeRecordActivity(userId, 'application', application.createdAt, db)
  return application
}

export async function updateJobApplication(
  userId: string,
  applicationId: string,
  input: UpdateJobApplicationInput,
) {
  if (
    input.resumeDocumentId &&
    !(await userOwnsResumeDocument(
      userId,
      input.resumeDocumentId,
    ))
  ) {
    throw new Error(
      'RESUME_DOCUMENT_NOT_FOUND',
    )
  }

  const outcome = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(jobApplications)
      .where(
        and(
          eq(
            jobApplications.id,
            applicationId,
          ),
          eq(
            jobApplications.userId,
            userId,
          ),
          isNull(
            jobApplications.archivedAt,
          ),
        ),
      )
      .limit(1)

    if (!current) {
      return null
    }

    const changedAt = new Date()

    const values: Partial<
      typeof jobApplications.$inferInsert
    > = {
      updatedAt: changedAt,
    }

    if (
      input.resumeDocumentId !== undefined
    ) {
      values.resumeDocumentId =
        input.resumeDocumentId
    }

    if (
      input.companyName !== undefined
    ) {
      values.companyName =
        input.companyName
    }

    if (
      input.roleTitle !== undefined
    ) {
      values.roleTitle =
        input.roleTitle
    }

    if (
      input.roleDescription !== undefined
    ) {
      values.roleDescription =
        input.roleDescription
    }

    if (
      input.jobUrl !== undefined
    ) {
      values.jobUrl =
        input.jobUrl
    }

    if (
      input.source !== undefined
    ) {
      values.source =
        input.source
    }

    if (
      input.appliedAt !== undefined
    ) {
      values.appliedAt =
        asDate(input.appliedAt)
    }

    if (
      input.stage !== undefined
    ) {
      values.stage =
        input.stage
    }

    if (
      input.outcome !== undefined
    ) {
      values.outcome =
        input.outcome
    }

    if (
      input.notes !== undefined
    ) {
      values.notes =
        input.notes
    }

    const [updated] = await tx
      .update(jobApplications)
      .set(values)
      .where(
        and(
          eq(
            jobApplications.id,
            applicationId,
          ),
          eq(
            jobApplications.userId,
            userId,
          ),
          isNull(
            jobApplications.archivedAt,
          ),
        ),
      )
      .returning()

    if (!updated) {
      return null
    }

    const events: Array<
      typeof applicationEvents.$inferInsert
    > = []

    const stageChanged =
      input.stage !== undefined &&
      input.stage !== current.stage

    const outcomeChanged =
      input.outcome !== undefined &&
      input.outcome !== current.outcome

    if (stageChanged) {
      events.push({
        applicationId,
        eventType: 'stage_changed',
        fromStage: current.stage,
        toStage: updated.stage,
        note:
          `Tahap diperbarui dari ${current.stage} menjadi ${updated.stage}.`,
        occurredAt: changedAt,
      })
    }

    if (outcomeChanged) {
      events.push({
        applicationId,
        eventType: 'outcome_changed',
        fromOutcome:
          current.outcome,
        toOutcome:
          updated.outcome,
        note:
          `Hasil diperbarui dari ${current.outcome} menjadi ${updated.outcome}.`,
        occurredAt: changedAt,
      })
    }

    const becameResponseState =
      (
        stageChanged &&
        RESPONSE_STAGES.has(
          updated.stage,
        )
      ) ||
      (
        outcomeChanged &&
        RESPONSE_OUTCOMES.has(
          updated.outcome,
        )
      )

    if (becameResponseState) {
      const [existingResponse] =
        await tx
          .select({
            id: applicationEvents.id,
          })
          .from(applicationEvents)
          .where(
            and(
              eq(
                applicationEvents.applicationId,
                applicationId,
              ),
              eq(
                applicationEvents.eventType,
                'response_received',
              ),
            ),
          )
          .limit(1)

      if (!existingResponse) {
        events.push({
          applicationId,
          eventType:
            'response_received',
          note:
            'Respons pertama dari perusahaan dicatat otomatis.',
          occurredAt:
            changedAt,
        })
      }
    }

    if (events.length === 0) {
      events.push({
        applicationId,
        eventType: 'updated',
        note:
          'Detail lamaran diperbarui.',
        occurredAt: changedAt,
      })
    }

    await tx
      .insert(applicationEvents)
      .values(events)

    return {
      updated,
      didStageOrOutcomeChange: stageChanged || outcomeChanged,
      changedAt,
    }
  })

  if (!outcome) {
    return null
  }

  // Edit catatan atau detail ringan tidak menambah streak — hanya perubahan tahap/hasil.
  if (outcome.didStageOrOutcomeChange) {
    await safeRecordActivity(userId, 'application', outcome.changedAt, db)
  }

  return outcome.updated
}

export async function recordJobApplicationFollowUp(
  userId: string,
  applicationId: string,
  note?: string,
) {
  const outcome = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ id: jobApplications.id })
      .from(jobApplications)
      .where(
        and(
          eq(jobApplications.id, applicationId),
          eq(jobApplications.userId, userId),
          isNull(jobApplications.archivedAt),
        ),
      )
      .limit(1)

    if (!current) return null

    const occurredAt = new Date()

    const [updated] = await tx
      .update(jobApplications)
      .set({ updatedAt: occurredAt })
      .where(
        and(
          eq(jobApplications.id, applicationId),
          eq(jobApplications.userId, userId),
          isNull(jobApplications.archivedAt),
        ),
      )
      .returning()

    if (!updated) return null

    await tx.insert(applicationEvents).values({
      applicationId,
      eventType: 'followed_up',
      note: note?.trim() || 'Follow-up lamaran dicatat.',
      occurredAt,
    })

    return { updated, occurredAt }
  })

  if (!outcome) return null

  try {
    await markSmartTodosDoneBySource(
      userId,
      { kind: 'follow_up', sourceId: applicationId },
      db,
      outcome.occurredAt,
    )
  } catch (error) {
    console.error('[job-application] mark follow_up done failed:', error instanceof Error ? error.message : error)
  }

  await safeRecordActivity(userId, 'application', outcome.occurredAt, db)
  return outcome.updated
}

export async function archiveJobApplication(
  userId: string,
  applicationId: string,
) {
  const archived = await db.transaction(async (tx) => {
    const changedAt = new Date()

    const [row] = await tx
      .update(jobApplications)
      .set({
        archivedAt: changedAt,
        updatedAt: changedAt,
      })
      .where(
        and(
          eq(
            jobApplications.id,
            applicationId,
          ),
          eq(
            jobApplications.userId,
            userId,
          ),
          isNull(
            jobApplications.archivedAt,
          ),
        ),
      )
      .returning()

    if (!row) {
      return null
    }

    await tx
      .insert(applicationEvents)
      .values({
        applicationId,
        eventType: 'archived',
        note:
          'Lamaran diarsipkan dari tracker aktif.',
        occurredAt: changedAt,
      })

    return row
  })

  if (archived) {
    invalidateFocusSyncCache(userId)
  }

  return archived
}
