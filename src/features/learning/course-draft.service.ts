import { randomUUID } from 'node:crypto'
import { and, desc, eq, like, or } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { learningCategories, learningCourses, learningCourseVersions } from '@/db/schema/learning'

import type { LearningContent, LearningCourseMetadata, LearningLesson, LearningModule, LearningQuiz } from './types'
import { versionedLearningContent } from './validation'

export type LearningDbClient = typeof appDb
export type LearningTx = Parameters<Parameters<LearningDbClient['transaction']>[0]>[0]

export async function createLearningCourseDraft(
  tx: LearningTx,
  input: {
    metadata: LearningCourseMetadata
    content: LearningContent
    createdBy: string | null
  },
): Promise<{ id: string }> {
  const [created] = await tx.insert(learningCourses).values({
    slug: input.metadata.slug,
    title: input.metadata.title,
    summary: input.metadata.summary,
    categoryId: input.metadata.categoryId,
    createdBy: input.createdBy,
  }).returning({ id: learningCourses.id })

  await tx.insert(learningCourseVersions).values({
    courseId: created.id,
    versionNumber: 1,
    content: versionedLearningContent(input.content, input.metadata),
  })

  return created
}

export async function resolveUniqueCourseSlug(tx: LearningTx, baseSlug: string): Promise<string> {
  const normalizedBase = baseSlug.slice(0, 100).replace(/-+$/g, '') || 'kelas-baru'
  const existing = await tx
    .select({ slug: learningCourses.slug })
    .from(learningCourses)
    .where(or(
      eq(learningCourses.slug, normalizedBase),
      like(learningCourses.slug, `${normalizedBase}-%`),
    ))

  const taken = new Set(existing.map((row) => row.slug))
  if (!taken.has(normalizedBase)) return normalizedBase

  for (let suffix = 2; suffix < 10_000; suffix += 1) {
    const suffixText = `-${suffix}`
    const prefix = normalizedBase.slice(0, Math.max(1, 100 - suffixText.length)).replace(/-+$/g, '')
    const candidate = `${prefix}${suffixText}`
    if (!taken.has(candidate)) return candidate
  }

  return `${normalizedBase.slice(0, 91)}-${randomUUID().slice(0, 8)}`
}

export async function ensureActiveCourseCategory(
  client: LearningDbClient,
  categoryId: string | null,
): Promise<boolean> {
  if (!categoryId) return true
  const [category] = await client
    .select({ isActive: learningCategories.isActive })
    .from(learningCategories)
    .where(eq(learningCategories.id, categoryId))
    .limit(1)

  return Boolean(category?.isActive)
}

export async function findCourseAndLatestDraft(
  client: LearningDbClient,
  courseId: string,
) {
  const [course] = await client
    .select({
      id: learningCourses.id,
      slug: learningCourses.slug,
      title: learningCourses.title,
      summary: learningCourses.summary,
      categoryId: learningCourses.categoryId,
      status: learningCourses.status,
    })
    .from(learningCourses)
    .where(eq(learningCourses.id, courseId))
    .limit(1)

  if (!course) return null

  const [latestVersion] = await client
    .select({
      id: learningCourseVersions.id,
      versionNumber: learningCourseVersions.versionNumber,
      status: learningCourseVersions.status,
      content: learningCourseVersions.content,
    })
    .from(learningCourseVersions)
    .where(eq(learningCourseVersions.courseId, courseId))
    .orderBy(desc(learningCourseVersions.versionNumber))
    .limit(1)

  return { course, latestVersion: latestVersion ?? null }
}

export function mergeGeneratedModulePreservingAdminEdits(params: {
  existingModule: LearningModule
  generatedModule: LearningModule
  overwrite: boolean
}): LearningModule {
  const { existingModule, generatedModule, overwrite } = params

  const mergedLessons = existingModule.lessons.map((existingLesson, index) => {
    const generatedLesson = generatedModule.lessons[index]
    const shouldKeepExisting = existingLesson.blocks.length > 0 && !overwrite
    return {
      id: existingLesson.id,
      title: existingLesson.title,
      blocks: shouldKeepExisting ? existingLesson.blocks : (generatedLesson?.blocks ?? existingLesson.blocks),
    }
  })

  const hasExistingQuiz = Boolean(existingModule.quiz && existingModule.quiz.questions.length > 0)
  const mergedQuiz = hasExistingQuiz && !overwrite
    ? existingModule.quiz
    : generatedModule.quiz

  return {
    id: existingModule.id,
    title: existingModule.title,
    description: existingModule.description,
    lessons: mergedLessons,
    quiz: mergedQuiz,
  }
}

export async function persistModuleGenerationOutcome(
  client: LearningDbClient,
  params: {
    courseId: string
    moduleId: string
    generatedModule?: LearningModule
    overwrite: boolean
    status: 'done' | 'failed'
    contentModel: string
    now: Date
  },
): Promise<{
  outcome: 'saved' | 'not_found' | 'conflict'
  module?: LearningModule
  content?: LearningContent
}> {
  return client.transaction(async (tx) => {
    const [course] = await tx
      .select({
        id: learningCourses.id,
        slug: learningCourses.slug,
        title: learningCourses.title,
        summary: learningCourses.summary,
        categoryId: learningCourses.categoryId,
        status: learningCourses.status,
      })
      .from(learningCourses)
      .where(eq(learningCourses.id, params.courseId))
      .for('update')
      .limit(1)

    if (!course) return { outcome: 'not_found' }

    const [latestVersion] = await tx
      .select({
        id: learningCourseVersions.id,
        versionNumber: learningCourseVersions.versionNumber,
        status: learningCourseVersions.status,
        content: learningCourseVersions.content,
      })
      .from(learningCourseVersions)
      .where(and(
        eq(learningCourseVersions.courseId, params.courseId),
      ))
      .orderBy(desc(learningCourseVersions.versionNumber))
      .for('update')
      .limit(1)

    if (course.status !== 'draft' || !latestVersion || latestVersion.status !== 'draft') {
      return { outcome: 'conflict' }
    }

    const currentContent = latestVersion.content
    const targetIndex = currentContent.modules.findIndex((mod) => mod.id === params.moduleId)
    if (targetIndex === -1) return { outcome: 'not_found' }

    const nextModules = currentContent.modules.map((mod, idx) => {
      if (idx !== targetIndex || params.status !== 'done' || !params.generatedModule) {
        return mod
      }
      return mergeGeneratedModulePreservingAdminEdits({
        existingModule: mod,
        generatedModule: params.generatedModule,
        overwrite: params.overwrite,
      })
    })

    const nextGeneration = currentContent.generation
      ? {
          ...currentContent.generation,
          contentModel: params.contentModel || currentContent.generation.contentModel,
          modules: {
            ...currentContent.generation.modules,
            [params.moduleId]: params.status,
          },
        }
      : {
          source: 'ai' as const,
          outlineModel: params.contentModel || 'manual',
          contentModel: params.contentModel || 'default',
          createdAt: params.now.toISOString(),
          modules: {
            ...Object.fromEntries(currentContent.modules.map((m) => [m.id, m.lessons.every((l) => l.blocks.length > 0) ? 'done' as const : 'pending' as const])),
            [params.moduleId]: params.status,
          },
        }

    const metadata: LearningCourseMetadata = currentContent.metadata ?? {
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      categoryId: course.categoryId,
    }

    const nextContent = versionedLearningContent(
      { modules: nextModules, generation: nextGeneration },
      metadata,
    )

    await tx
      .update(learningCourseVersions)
      .set({ content: nextContent, updatedAt: params.now })
      .where(eq(learningCourseVersions.id, latestVersion.id))

    await tx
      .update(learningCourses)
      .set({ updatedAt: params.now })
      .where(eq(learningCourses.id, params.courseId))

    return {
      outcome: 'saved',
      module: nextModules[targetIndex],
      content: nextContent,
    }
  })
}

export async function persistModuleStepOutcome(
  client: LearningDbClient,
  params: {
    courseId: string
    moduleId: string
    step:
      | { type: 'lesson'; lessonIndex: number; generatedLesson?: LearningLesson }
      | { type: 'quiz'; generatedQuiz?: LearningQuiz }
    overwrite: boolean
    includeQuiz: boolean
    stepStatus: 'done' | 'failed'
    contentModel: string
    now: Date
  },
): Promise<{
  outcome: 'saved' | 'not_found' | 'conflict'
  module?: LearningModule
  content?: LearningContent
  moduleStatus?: 'pending' | 'done' | 'failed'
}> {
  return client.transaction(async (tx) => {
    const [course] = await tx
      .select({
        id: learningCourses.id,
        slug: learningCourses.slug,
        title: learningCourses.title,
        summary: learningCourses.summary,
        categoryId: learningCourses.categoryId,
        status: learningCourses.status,
      })
      .from(learningCourses)
      .where(eq(learningCourses.id, params.courseId))
      .for('update')
      .limit(1)

    if (!course) return { outcome: 'not_found' }

    const [latestVersion] = await tx
      .select({
        id: learningCourseVersions.id,
        versionNumber: learningCourseVersions.versionNumber,
        status: learningCourseVersions.status,
        content: learningCourseVersions.content,
      })
      .from(learningCourseVersions)
      .where(eq(learningCourseVersions.courseId, params.courseId))
      .orderBy(desc(learningCourseVersions.versionNumber))
      .for('update')
      .limit(1)

    if (course.status !== 'draft' || !latestVersion || latestVersion.status !== 'draft') {
      return { outcome: 'conflict' }
    }

    const currentContent = latestVersion.content
    const targetIndex = currentContent.modules.findIndex((mod) => mod.id === params.moduleId)
    if (targetIndex === -1) return { outcome: 'not_found' }

    const targetModule = currentContent.modules[targetIndex]
    let updatedModule: LearningModule = targetModule

    if (params.stepStatus === 'done') {
      if (params.step.type === 'lesson' && params.step.generatedLesson) {
        const lIdx = params.step.lessonIndex
        const existingLesson = targetModule.lessons[lIdx]
        if (existingLesson) {
          const shouldKeep = existingLesson.blocks.length > 0 && !params.overwrite
          const nextBlocks = shouldKeep ? existingLesson.blocks : params.step.generatedLesson.blocks
          const nextStatus = shouldKeep ? (existingLesson.status ?? 'manual_draft') : ('ai_draft' as const)
          const nextLessons = targetModule.lessons.map((lesson, idx) =>
            idx === lIdx ? { ...lesson, blocks: nextBlocks, status: nextStatus } : lesson,
          )
          const nextQuiz = !shouldKeep && targetModule.quiz && targetModule.quiz.status === 'reviewed'
            ? { ...targetModule.quiz, status: 'needs_review' as const }
            : targetModule.quiz
          updatedModule = { ...targetModule, lessons: nextLessons, quiz: nextQuiz }
        }
      } else if (params.step.type === 'quiz' && params.step.generatedQuiz) {
        const hasExistingQuiz = Boolean(targetModule.quiz && targetModule.quiz.questions.length > 0)
        const shouldKeep = hasExistingQuiz && !params.overwrite
        const nextQuiz = shouldKeep
          ? targetModule.quiz
          : { ...params.step.generatedQuiz, status: 'ai_draft' as const }
        updatedModule = { ...targetModule, quiz: nextQuiz }
      }
    }

    const nextModules = currentContent.modules.map((mod, idx) =>
      idx === targetIndex ? updatedModule : mod,
    )

    let moduleStatus: 'pending' | 'done' | 'failed'
    if (params.stepStatus === 'failed') {
      moduleStatus = 'failed'
    } else {
      const allLessonsFilled = updatedModule.lessons.every((l) => l.blocks.length > 0)
      const quizReady = !params.includeQuiz || Boolean(updatedModule.quiz && updatedModule.quiz.questions.length > 0)
      moduleStatus = allLessonsFilled && quizReady ? 'done' : 'pending'
    }

    const generatedLessonId = params.stepStatus === 'done' && params.step.type === 'lesson'
      ? updatedModule.lessons[params.step.lessonIndex]?.id
      : undefined
    const nextLessonAudit = generatedLessonId
      ? {
          ...(currentContent.generation?.lessons ?? {}),
          [generatedLessonId]: {
            model: params.contentModel || 'default',
            generatedAt: params.now.toISOString(),
          },
        }
      : currentContent.generation?.lessons

    const nextGeneration = currentContent.generation
      ? {
          ...currentContent.generation,
          contentModel: params.contentModel || currentContent.generation.contentModel,
          modules: {
            ...currentContent.generation.modules,
            [params.moduleId]: moduleStatus,
          },
          ...(nextLessonAudit ? { lessons: nextLessonAudit } : {}),
        }
      : {
          source: 'manual' as const,
          outlineModel: 'manual',
          contentModel: params.contentModel || 'default',
          createdAt: params.now.toISOString(),
          modules: {
            ...Object.fromEntries(
              currentContent.modules.map((m) => [
                m.id,
                m.id === params.moduleId
                  ? moduleStatus
                  : m.lessons.every((l) => l.blocks.length > 0)
                    ? ('done' as const)
                    : ('pending' as const),
              ]),
            ),
          },
          ...(nextLessonAudit ? { lessons: nextLessonAudit } : {}),
        }

    const metadata: LearningCourseMetadata = currentContent.metadata ?? {
      slug: course.slug,
      title: course.title,
      summary: course.summary,
      categoryId: course.categoryId,
    }

    const nextContent = versionedLearningContent(
      { modules: nextModules, generation: nextGeneration },
      metadata,
    )

    await tx
      .update(learningCourseVersions)
      .set({ content: nextContent, updatedAt: params.now })
      .where(eq(learningCourseVersions.id, latestVersion.id))

    await tx
      .update(learningCourses)
      .set({ updatedAt: params.now })
      .where(eq(learningCourses.id, params.courseId))

    return {
      outcome: 'saved',
      module: updatedModule,
      content: nextContent,
      moduleStatus,
    }
  })
}
