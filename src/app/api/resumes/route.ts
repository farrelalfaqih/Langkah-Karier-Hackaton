import { and, desc, eq, isNull } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { users } from '@/db/schema/auth'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { getCurrentUser } from '@/features/auth/server'
import { calculateResumeCompletion, createEmptyResumeContent, normalizeTemplateKey } from '@/features/resume-builder/lib/defaults'
import { CreateResumeSchema, describeResumeValidationError, ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import {
  invalidateFocusSyncCache,
  markSmartTodosDoneBySource,
  markUserFeatureTargetsDone,
  safeRecordActivity,
} from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const rows = await db
    .select({
      id: resumes.id,
      title: resumes.title,
      templateKey: resumes.templateKey,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(and(eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
    .orderBy(desc(resumes.updatedAt))

  const items = await Promise.all(rows.map(async (row) => {
    const [latest] = await db
      .select({ content: resumeVersions.content })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, row.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1)

    const parsed = ResumeContentSchema.safeParse(latest?.content)
    const content = parsed.success ? parsed.data : createEmptyResumeContent({ email: user.email })

    return {
      id: row.id,
      title: row.title,
      templateKey: normalizeTemplateKey(row.templateKey),
      updatedAt: row.updatedAt.toISOString(),
      targetRole: content.target.role,
      completion: calculateResumeCompletion(content),
    }
  }))

  return NextResponse.json({ items })
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const parsed = CreateResumeSchema.safeParse(body ?? {})

  if (!parsed.success) {
    return NextResponse.json(describeResumeValidationError(parsed.error), { status: 400 })
  }

  const [profile] = await db
    .select({ fullName: users.fullName })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1)

  const content = createEmptyResumeContent({
    email: user.email,
    fullName: profile?.fullName,
  })

  let validSourceAnalysisId: string | null = null
  if (parsed.data.sourceAnalysisId) {
    const [ownedAnalysis] = await db
      .select({ id: analyses.id })
      .from(analyses)
      .where(and(
        eq(analyses.id, parsed.data.sourceAnalysisId),
        eq(analyses.userId, user.id),
        isNull(analyses.deletedAt),
      ))
      .limit(1)
    if (ownedAnalysis) {
      validSourceAnalysisId = ownedAnalysis.id
    }
  }

  const result = await db.transaction(async (tx) => {
    const [resume] = await tx
      .insert(resumes)
      .values({
        userId: user.id,
        sourceAnalysisId: validSourceAnalysisId,
        title: parsed.data.title || 'CV Baru',
        templateKey: parsed.data.templateKey || 'professional',
      })
      .returning({ id: resumes.id })

    await tx.insert(resumeVersions).values({
      resumeId: resume.id,
      versionNumber: 1,
      sourceType: 'builder_draft',
      schemaVersion: 1,
      content,
    })

    return resume
  })

  await safeRecordActivity(user.id, 'resume', new Date(), db, { sourceId: result.id })
  if (validSourceAnalysisId) {
    await markSmartTodosDoneBySource(user.id, { kind: 'import_analysis', sourceId: validSourceAnalysisId }, db).catch(() => 0)
    await markUserFeatureTargetsDone(user.id, { source: 'analysis', sourceId: validSourceAnalysisId, targetAction: 'import' }, db).catch(() => 0)
  }
  invalidateFocusSyncCache(user.id)

  return NextResponse.json({ resumeId: result.id }, { status: 201 })
}

