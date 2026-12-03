import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { and, desc, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { requireUser } from '@/features/auth/server'
import { ResumeBuilder } from '@/features/resume-builder/components/ResumeBuilder'
import { applyProfileNameToResumeContent, createEmptyResumeContent, normalizeTemplateKey } from '@/features/resume-builder/lib/defaults'
import { ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'
import { getDefaultGoPlan, resolveGoPlanPrice } from '@/features/wallet/lib/go-plans'

export const metadata: Metadata = { title: 'Editor CV — Langkah Karier' }

export default async function ResumeEditorPage({ params }: { params: Promise<{ resumeId: string }> }) {
  const user = await requireUser('/dashboard/buat-cv')
  const { resumeId } = await params

  const [resume] = await db
    .select({ id: resumes.id, title: resumes.title, templateKey: resumes.templateKey, editorStep: resumes.editorStep })
    .from(resumes)
    .where(and(eq(resumes.id, resumeId), eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
    .limit(1)

  if (!resume) notFound()

  const [[latest], [profile], aiPass] = await Promise.all([
    db
      .select({ content: resumeVersions.content })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resume.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1),
    db
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1),
    getResumeAiPassSummary(user.id),
  ])

  const parsed = ResumeContentSchema.safeParse(latest?.content)
  const profileFullName = profile?.fullName?.trim()
  const storedContent = parsed.success
    ? parsed.data
    : createEmptyResumeContent({ email: user.email, fullName: profileFullName })
  const content = applyProfileNameToResumeContent(storedContent, profileFullName)
  const defaultPlan = getDefaultGoPlan()
  const defaultPricing = resolveGoPlanPrice(defaultPlan)

  return (
    <ResumeBuilder
      resumeId={resume.id}
      initialTitle={resume.title}
      initialTemplateKey={normalizeTemplateKey(resume.templateKey)}
      initialEditorStep={resume.editorStep}
      initialContent={content}
      optimizationPrice={defaultPricing.price}
      aiPassDurationDays={defaultPlan.days}
      aiPassBonusCredits={defaultPlan.bonusCredits}
      initialAiPass={aiPass}
    />
  )
}

