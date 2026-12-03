import type { Metadata } from 'next'
import { and, desc, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { requireUser } from '@/features/auth/server'
import { ResumeLanding } from '@/features/resume-builder/components/ResumeLanding'
import { calculateResumeCompletion, createEmptyResumeContent, normalizeTemplateKey } from '@/features/resume-builder/lib/defaults'
import { ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import { listDraftEligibleAnalyses } from '@/features/resume-builder/server/draft-from-analysis'

export const metadata: Metadata = { title: 'CV Saya — Langkah Karier' }

export default async function ResumeBuilderLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ analysisId?: string }>
}) {
  const user = await requireUser('/dashboard/buat-cv')
  const { analysisId: initialAnalysisId } = await searchParams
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
      content,
    }
  }))

  const analysisRows = await listDraftEligibleAnalyses(user.id, db)

  const analysisOptions = analysisRows.map((row) => ({
    id: row.id,
    targetRole: row.targetRole,
    careerLevel: row.careerLevel,
    createdAt: row.createdAt.toISOString(),
  }))

  return (
    <ResumeLanding
      initialItems={items}
      analysisOptions={analysisOptions}
      initialAnalysisId={initialAnalysisId}
    />
  )
}
