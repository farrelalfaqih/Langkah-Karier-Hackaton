import { and, desc, eq, isNull } from 'drizzle-orm'

import type { db } from '@/db'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { calculateResumeCompletion } from '../lib/defaults'
import { ResumeContentSchema } from '../schemas/resume.schema'
import type { ResumeContent, ResumeTemplateKey } from '../types'

interface SaveResumeDraftInput {
  resumeId: string
  userId: string
  title: string
  templateKey: ResumeTemplateKey
  editorStep: number
  content: ResumeContent
  autosave: boolean
}

/** Autosave memperbarui satu versi kerja; simpan manual membuat checkpoint baru. */
export async function saveResumeDraft(client: typeof db, input: SaveResumeDraftInput): Promise<{
  versionNumber: number
  savedAt: Date
  completionIncreased: boolean
  changedExperienceIds: string[]
} | null> {
  const savedAt = new Date()
  return client.transaction(async (tx) => {
    // Lock satu CV sebelum membaca nomor versi agar dua tab tidak membuat
    // version_number yang sama.
    const [owned] = await tx
      .select({ id: resumes.id })
      .from(resumes)
      .where(and(eq(resumes.id, input.resumeId), eq(resumes.userId, input.userId), isNull(resumes.deletedAt)))
      .for('update')
      .limit(1)
    if (!owned) return null

    const [latest] = await tx
      .select({
        id: resumeVersions.id,
        versionNumber: resumeVersions.versionNumber,
        sourceType: resumeVersions.sourceType,
        content: resumeVersions.content,
      })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, input.resumeId))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1)

    const prevParsed = ResumeContentSchema.safeParse(latest?.content)
    const prevCompletion = prevParsed.success ? calculateResumeCompletion(prevParsed.data) : 0
    const nextCompletion = calculateResumeCompletion(input.content)
    const completionIncreased = nextCompletion > prevCompletion

    const prevDescriptions = new Map(
      prevParsed.success
        ? prevParsed.data.experiences.map((exp) => [exp.id, exp.description.trim()])
        : [],
    )
    const changedExperienceIds = input.content.experiences
      .filter((exp) => {
        const nextDesc = exp.description.trim()
        if (nextDesc.length < 20) return false
        const prevDesc = prevDescriptions.get(exp.id)
        return prevDesc === undefined ? nextDesc.length >= 30 : nextDesc !== prevDesc
      })
      .map((exp) => exp.id)

    await tx.update(resumes).set({
      title: input.title,
      templateKey: input.templateKey,
      editorStep: input.editorStep,
      updatedAt: savedAt,
    }).where(eq(resumes.id, input.resumeId))

    if (input.autosave && latest?.sourceType === 'autosave_draft') {
      await tx.update(resumeVersions)
        .set({ content: input.content })
        .where(eq(resumeVersions.id, latest.id))
      return {
        versionNumber: latest.versionNumber,
        savedAt,
        completionIncreased,
        changedExperienceIds,
      }
    }

    const versionNumber = (latest?.versionNumber ?? 0) + 1
    await tx.insert(resumeVersions).values({
      resumeId: input.resumeId,
      versionNumber,
      sourceType: input.autosave ? 'autosave_draft' : 'builder_draft',
      schemaVersion: 1,
      content: input.content,
    })
    return {
      versionNumber,
      savedAt,
      completionIncreased,
      changedExperienceIds,
    }
  })
}
