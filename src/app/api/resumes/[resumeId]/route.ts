import { and, desc, eq, isNull } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { getCurrentUser } from '@/features/auth/server'
import { describeResumeValidationError, UpdateResumeSchema } from '@/features/resume-builder/schemas/resume.schema'
import { saveResumeDraft } from '@/features/resume-builder/services/resume-draft.service'
import {
  invalidateFocusSyncCache,
  markUserFeatureTargetsDone,
  reconcileResumeTodosAfterSave,
  safeRecordActivity,
} from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

async function findOwnedResume(resumeId: string, userId: string) {
  const [resume] = await db
    .select({
      id: resumes.id,
      title: resumes.title,
      templateKey: resumes.templateKey,
      editorStep: resumes.editorStep,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(and(eq(resumes.id, resumeId), eq(resumes.userId, userId), isNull(resumes.deletedAt)))
    .limit(1)

  return resume ?? null
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ resumeId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { resumeId } = await params
  const resume = await findOwnedResume(resumeId, user.id)

  if (!resume) {
    return NextResponse.json({ error: 'Draft CV tidak ditemukan.' }, { status: 404 })
  }

  const [version] = await db
    .select({
      versionNumber: resumeVersions.versionNumber,
      content: resumeVersions.content,
    })
    .from(resumeVersions)
    .where(eq(resumeVersions.resumeId, resume.id))
    .orderBy(desc(resumeVersions.versionNumber))
    .limit(1)

  return NextResponse.json({ resume, version })
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ resumeId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { resumeId } = await params
  const body = await request.json().catch(() => null)
  const parsed = UpdateResumeSchema.safeParse(body)
  const autosave = body !== null && typeof body === 'object' && body.saveMode === 'autosave'

  if (!parsed.success) {
    return NextResponse.json(describeResumeValidationError(parsed.error), { status: 400 })
  }

  const ownedResume = await findOwnedResume(resumeId, user.id)

  if (!ownedResume) {
    return NextResponse.json({ error: 'Draft CV tidak ditemukan.' }, { status: 404 })
  }

  const saved = await saveResumeDraft(db, { resumeId, userId: user.id, ...parsed.data, autosave })
  if (!saved) return NextResponse.json({ error: 'Draft CV tidak ditemukan.' }, { status: 404 })

  let fixedAssignedBullet = false
  if (saved.completionIncreased || saved.changedExperienceIds.length > 0) {
    try {
      const reconciled = await reconcileResumeTodosAfterSave(
        user.id,
        resumeId,
        parsed.data.content,
        saved.changedExperienceIds,
        db,
        saved.savedAt,
      )
      fixedAssignedBullet = reconciled.fixedAssignedBullet
    } catch (error) {
      console.error('[resumes.PUT] reconcileResumeTodosAfterSave failed:', error instanceof Error ? error.message : error)
    }
  }

  if (saved.completionIncreased || fixedAssignedBullet) {
    await safeRecordActivity(user.id, 'resume', saved.savedAt, db, { sourceId: resumeId })
  } else {
    if (!autosave) {
      const doneTargets = await markUserFeatureTargetsDone(user.id, { source: 'resume', sourceId: resumeId }, db, saved.savedAt).catch(() => 0)
      if (doneTargets > 0) {
        await safeRecordActivity(user.id, 'resume', saved.savedAt, db, { sourceId: resumeId })
      }
    }
    if (saved.changedExperienceIds.length > 0) {
      invalidateFocusSyncCache(user.id)
    }
  }

  return NextResponse.json({ success: true, versionNumber: saved.versionNumber, savedAt: saved.savedAt.toISOString() })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ resumeId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const { resumeId } = await params
  const deleted = await db
    .update(resumes)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(resumes.id, resumeId), eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
    .returning({ id: resumes.id })

  if (deleted.length === 0) {
    return NextResponse.json({ error: 'Draft CV tidak ditemukan.' }, { status: 404 })
  }

  invalidateFocusSyncCache(user.id)

  return NextResponse.json({ success: true })
}

