import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import type { db as appDb } from '@/db'
import { consumeWindowRateLimitWithClient } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'

import {
  createLearningCourseDraft,
  ensureActiveCourseCategory,
  findCourseAndLatestDraft,
  persistModuleGenerationOutcome,
  persistModuleStepOutcome,
  resolveUniqueCourseSlug,
  type LearningDbClient,
} from '../course-draft.service'
import type { LearningContent, LearningCourseMetadata, LearningLesson, LearningQuiz } from '../types'
import { learningContentSchema, learningCourseMetadata, resolveEffectiveLessonStatus } from '../validation'
import {
  COURSE_RATE_LIMIT_WINDOW_MS,
  getAiCourseDailyLimit,
  resolveCourseStageTarget,
} from './config'
import {
  generateCourseOutline,
  generateLessonContent,
  generateModuleContent,
  generateModuleQuiz,
  type CourseGenerationDeps,
} from './course-generation.service'
import {
  CourseBriefSchema,
  CourseGenerationError,
  EditableCourseOutlineSchema,
  normalizeCourseSlug,
  type CourseBrief,
  type CourseOutline,
} from './schemas'

export type AdminUser = { id: string; email: string }

export interface AdminAiHandlerDeps extends CourseGenerationDeps {
  db?: LearningDbClient
  getUser?: () => Promise<{ id: string; email: string | null } | null>
  isAdmin?: (email?: string | null) => boolean
  dailyLimit?: number
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const DraftFromOutlineBodySchema = z.object({
  brief: CourseBriefSchema,
  categoryId: z.uuid().nullable().optional().transform((val) => val ?? null),
  outline: EditableCourseOutlineSchema,
  outlineModel: z.string().trim().min(1).max(160).optional(),
})

const GenerateModuleStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('lesson'),
    lessonIndex: z.number().int().min(0).max(49),
  }),
  z.object({
    type: z.literal('quiz'),
  }),
])

const GenerateModuleBodySchema = z.object({
  brief: CourseBriefSchema.optional(),
  overwrite: z.boolean().optional().default(false),
  step: GenerateModuleStepSchema.optional(),
})

async function requireAdminActor(deps?: AdminAiHandlerDeps): Promise<
  | { ok: true; user: { id: string; email: string | null } }
  | { ok: false; response: NextResponse }
> {
  const user = await (deps?.getUser ?? getCurrentUser)()
  const checkAdmin = deps?.isAdmin ?? isAdminEmail
  if (!user || !checkAdmin(user.email)) {
    return { ok: false, response: NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 }) }
  }
  return { ok: true, user }
}

async function getDefaultDb(deps?: AdminAiHandlerDeps): Promise<LearningDbClient> {
  if (deps?.db) return deps.db
  const mod = await import('@/db')
  return mod.db
}

async function enforceAiCourseRateLimit(
  activeDb: LearningDbClient,
  userId: string,
  deps?: AdminAiHandlerDeps,
): Promise<NextResponse | null> {
  const limit = deps?.dailyLimit ?? getAiCourseDailyLimit()
  const now = deps?.now ? deps.now() : new Date()
  const decision = await consumeWindowRateLimitWithClient(activeDb as unknown as typeof appDb, {
    key: `course-ai:${userId}`,
    limit,
    windowMs: COURSE_RATE_LIMIT_WINDOW_MS,
    now,
  })

  if (!decision.allowed) {
    return NextResponse.json(
      { error: 'Batas harian pembuatan kelas AI tercapai. Coba lagi besok.' },
      {
        status: 429,
        headers: { 'Retry-After': String(decision.retryAfterSeconds ?? 3600) },
      },
    )
  }

  return null
}

function buildFallbackBriefFromDraft(params: {
  metadata: LearningCourseMetadata
  content: LearningContent
  targetLessonCount: number
}): CourseBrief {
  const hasAnyQuiz = params.content.modules.some((mod) => mod.quiz !== null)
  const fullyFinishedModules = params.content.modules.filter((mod) =>
    mod.lessons.length > 0 &&
    mod.lessons.every((lesson) => lesson.blocks.length > 0) &&
    params.content.generation?.modules?.[mod.id] !== 'pending',
  )
  const inferredIncludeQuiz = hasAnyQuiz
    ? true
    : fullyFinishedModules.length > 0
      ? fullyFinishedModules.some((mod) => mod.quiz !== null)
      : true

  const safeTopic = params.metadata.title.trim().length >= 3
    ? params.metadata.title.trim().slice(0, 200)
    : 'Kelas Pelatihan Karier'

  return {
    topic: safeTopic,
    targetAudience: params.metadata.targetAudience?.trim() || 'Pencari kerja dan profesional Indonesia',
    level: params.metadata.level ?? 'pemula',
    moduleCount: Math.min(8, Math.max(2, params.content.modules.length)),
    lessonsPerModule: Math.min(5, Math.max(2, params.targetLessonCount)),
    includeQuiz: inferredIncludeQuiz,
    includeImageSuggestions: true,
    notes: (params.metadata.styleNotes?.trim() || params.metadata.summary.trim()).slice(0, 1000),
  }
}

export async function handleAdminOutlineRequest(
  request: Request,
  deps?: AdminAiHandlerDeps,
): Promise<NextResponse> {
  const auth = await requireAdminActor(deps)
  if (!auth.ok) return auth.response

  const rawBody = await request.json().catch(() => null)
  const parsed = CourseBriefSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Brief kelas tidak valid.' },
      { status: 400 },
    )
  }

  const activeDb = await getDefaultDb(deps)
  const rateLimitResponse = await enforceAiCourseRateLimit(activeDb, auth.user.id, deps)
  if (rateLimitResponse) return rateLimitResponse

  try {
    const result = await generateCourseOutline(parsed.data, deps)
    return NextResponse.json(result, { status: 200 })
  } catch (error) {
    if (error instanceof CourseGenerationError) {
      const status = error.code === 'INVALID_BRIEF' ? 400 : error.code === 'INVALID_OUTPUT' ? 422 : 502
      return NextResponse.json({ error: error.message }, { status })
    }
    return NextResponse.json(
      { error: 'Layanan AI sedang tidak merespons. Coba ulangi proses ini.' },
      { status: 502 },
    )
  }
}

export async function handleAdminCreateAiDraftRequest(
  request: Request,
  deps?: AdminAiHandlerDeps,
): Promise<NextResponse> {
  const auth = await requireAdminActor(deps)
  if (!auth.ok) return auth.response

  const rawBody = await request.json().catch(() => null)
  const parsed = DraftFromOutlineBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Data kerangka kelas tidak valid.' },
      { status: 400 },
    )
  }

  const activeDb = await getDefaultDb(deps)
  if (!(await ensureActiveCourseCategory(activeDb, parsed.data.categoryId))) {
    return NextResponse.json({ error: 'Pilih kategori kelas yang tersedia.' }, { status: 400 })
  }

  const now = (deps?.now ?? (() => new Date()))()
  const outlineTarget = resolveCourseStageTarget('outline')
  const contentTarget = resolveCourseStageTarget('content')

  const modules = parsed.data.outline.modules.map((mod) => ({
    id: randomUUID(),
    title: mod.title.trim().slice(0, 160),
    description: mod.description.trim().slice(0, 600),
    ...(mod.quizEnabled !== undefined ? { quizEnabled: mod.quizEnabled } : {}),
    ...(mod.quizQuestionCount !== undefined ? { quizQuestionCount: mod.quizQuestionCount } : {}),
    lessons: mod.lessons.map((lesson) => ({
      id: randomUUID(),
      title: lesson.title.trim().slice(0, 160),
      ...(lesson.brief ? { brief: lesson.brief } : {}),
      status: 'empty' as const,
      blocks: [],
    })),
    quiz: null,
  }))

  const generationStatus = Object.fromEntries(modules.map((mod) => [mod.id, 'pending' as const]))
  const initialContent: LearningContent = {
    modules,
    generation: {
      source: 'ai',
      outlineModel: parsed.data.outlineModel || outlineTarget.modelLabel,
      contentModel: deps?.model || contentTarget.modelLabel,
      createdAt: now.toISOString(),
      modules: generationStatus,
    },
  }

  const schemaCheck = learningContentSchema.safeParse(initialContent)
  if (!schemaCheck.success) {
    return NextResponse.json(
      { error: schemaCheck.error.issues[0]?.message ?? 'Struktur draf kelas tidak valid.' },
      { status: 400 },
    )
  }

  try {
    const result = await activeDb.transaction(async (tx) => {
      const uniqueSlug = await resolveUniqueCourseSlug(
        tx,
        normalizeCourseSlug(parsed.data.outline.slug, parsed.data.outline.title),
      )

      const metadata: LearningCourseMetadata = {
        slug: uniqueSlug,
        title: parsed.data.outline.title.trim().slice(0, 160),
        summary: parsed.data.outline.summary.trim().slice(0, 1200),
        categoryId: parsed.data.categoryId,
      }

      const created = await createLearningCourseDraft(tx, {
        metadata,
        content: initialContent,
        createdBy: auth.user.id,
      })

      return {
        course: {
          id: created.id,
          ...metadata,
          status: 'draft' as const,
          versionNumber: 1,
          hasDraft: true,
          participants: 0,
        },
        content: {
          ...initialContent,
          metadata,
        },
      }
    })

    return NextResponse.json(result, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Draf kelas gagal disimpan.' }, { status: 500 })
  }
}

export async function handleAdminGenerateModuleRequest(
  request: Request,
  params: { courseId: string; moduleId: string },
  deps?: AdminAiHandlerDeps,
): Promise<NextResponse> {
  const auth = await requireAdminActor(deps)
  if (!auth.ok) return auth.response

  if (!UUID_REGEX.test(params.courseId) || !UUID_REGEX.test(params.moduleId)) {
    return NextResponse.json({ error: 'ID kelas atau modul tidak valid.' }, { status: 400 })
  }

  const rawBody = await request.json().catch(() => ({}))
  const parsedBody = GenerateModuleBodySchema.safeParse(rawBody ?? {})
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message ?? 'Permintaan penulisan modul tidak valid.' },
      { status: 400 },
    )
  }

  const activeDb = await getDefaultDb(deps)

  // Langkah 1 (sebelum panggil AI & di luar transaksi): pastikan draft & modul ada.
  const snapshot = await findCourseAndLatestDraft(activeDb, params.courseId)
  if (!snapshot) {
    return NextResponse.json({ error: 'Kelas tidak ditemukan.' }, { status: 404 })
  }

  if (snapshot.course.status !== 'draft' || !snapshot.latestVersion || snapshot.latestVersion.status !== 'draft') {
    return NextResponse.json(
      { error: 'Hanya kelas berstatus draf yang dapat ditulis dengan bantuan AI.' },
      { status: 409 },
    )
  }

  const draftContent = snapshot.latestVersion.content
  const targetModuleIndex = draftContent.modules.findIndex((mod) => mod.id === params.moduleId)
  if (targetModuleIndex === -1) {
    return NextResponse.json({ error: 'Modul tidak ditemukan pada draf kelas.' }, { status: 404 })
  }

  const targetModule = draftContent.modules[targetModuleIndex]

  const metadata = learningCourseMetadata(draftContent, snapshot.course)
  const outlineSnapshot: CourseOutline = {
    title: metadata.title,
    slug: metadata.slug,
    summary: metadata.summary,
    modules: draftContent.modules.map((mod) => ({
      title: mod.title,
      description: mod.description,
      quizEnabled: mod.quizEnabled,
      quizQuestionCount: mod.quizQuestionCount,
      lessons: mod.lessons.map((lesson) => ({
        title: lesson.title,
        brief: lesson.brief,
      })),
    })),
  }

  const brief = parsedBody.data.brief ?? buildFallbackBriefFromDraft({
    metadata,
    content: draftContent,
    targetLessonCount: targetModule.lessons.length,
  })

  const now = (deps?.now ?? (() => new Date()))()
  const contentTarget = resolveCourseStageTarget('content')
  const step = parsedBody.data.step

  if (step) {
    if (step.type === 'lesson') {
      if (step.lessonIndex >= targetModule.lessons.length) {
        return NextResponse.json({ error: 'Indeks materi di luar batas modul.' }, { status: 400 })
      }
      const targetLesson = targetModule.lessons[step.lessonIndex]
      if (draftContent.generation?.source === 'manual') {
        const hasObjective = Boolean(targetLesson.brief?.objective?.trim())
        const hasKeyPoints = Boolean(targetLesson.brief?.keyPoints?.some((p) => p.trim().length > 0))
        if (!hasObjective || !hasKeyPoints) {
          return NextResponse.json(
            { error: `Lengkapi tujuan belajar dan minimal 1 poin wajib dibahas pada brief materi "${targetLesson.title}" sebelum generate.` },
            { status: 400 },
          )
        }
      }
      if (!parsedBody.data.overwrite && targetLesson.blocks.length > 0) {
        return NextResponse.json({
          module: targetModule,
          content: draftContent,
          skipped: true,
        }, { status: 200 })
      }
    } else if (step.type === 'quiz') {
      if (targetModule.quizEnabled === false) {
        return NextResponse.json({ error: 'Kuis dinonaktifkan pada modul ini.' }, { status: 400 })
      }
      if (!brief.includeQuiz && targetModule.quizEnabled !== true) {
        return NextResponse.json({
          module: targetModule,
          content: draftContent,
          skipped: true,
        }, { status: 200 })
      }
      if (draftContent.generation?.source === 'manual') {
        const hasUnreviewed = targetModule.lessons.some((l) => resolveEffectiveLessonStatus(l) !== 'reviewed')
        if (hasUnreviewed) {
          return NextResponse.json(
            { error: 'Tandai semua materi di modul ini sudah direview terlebih dahulu sebelum membuat kuis.' },
            { status: 400 },
          )
        }
      }
      if (!parsedBody.data.overwrite && Boolean(targetModule.quiz && targetModule.quiz.questions.length > 0)) {
        return NextResponse.json({
          module: targetModule,
          content: draftContent,
          skipped: true,
        }, { status: 200 })
      }
    }

    const rateLimitResponse = await enforceAiCourseRateLimit(activeDb, auth.user.id, deps)
    if (rateLimitResponse) return rateLimitResponse

    if (step.type === 'lesson') {
      let generatedLesson: LearningLesson
      try {
        const result = await generateLessonContent({
          brief,
          outline: outlineSnapshot,
          moduleIndex: targetModuleIndex,
          lessonIndex: step.lessonIndex,
        }, deps)
        generatedLesson = result.lesson
      } catch (error) {
        await persistModuleStepOutcome(activeDb, {
          courseId: params.courseId,
          moduleId: params.moduleId,
          step: { type: 'lesson', lessonIndex: step.lessonIndex },
          overwrite: parsedBody.data.overwrite,
          includeQuiz: brief.includeQuiz,
          stepStatus: 'failed',
          contentModel: deps?.model || contentTarget.modelLabel,
          now,
        })
        if (error instanceof CourseGenerationError) {
          const status = error.code === 'INVALID_BRIEF' ? 400 : error.code === 'INVALID_OUTPUT' ? 422 : 502
          return NextResponse.json({ error: error.message }, { status })
        }
        return NextResponse.json(
          { error: 'Layanan AI sedang tidak merespons. Coba ulangi materi ini.' },
          { status: 502 },
        )
      }

      const persisted = await persistModuleStepOutcome(activeDb, {
        courseId: params.courseId,
        moduleId: params.moduleId,
        step: { type: 'lesson', lessonIndex: step.lessonIndex, generatedLesson },
        overwrite: parsedBody.data.overwrite,
        includeQuiz: brief.includeQuiz,
        stepStatus: 'done',
        contentModel: deps?.model || contentTarget.modelLabel,
        now,
      })

      if (persisted.outcome === 'not_found') {
        return NextResponse.json({ error: 'Modul atau kelas sudah dihapus dari draf.' }, { status: 404 })
      }
      if (persisted.outcome === 'conflict') {
        return NextResponse.json(
          { error: 'Kelas sudah diterbitkan atau draf berubah saat AI memproses.' },
          { status: 409 },
        )
      }

      return NextResponse.json({
        module: persisted.module,
        content: persisted.content,
        moduleStatus: persisted.moduleStatus,
        model: deps?.model || contentTarget.modelLabel,
      }, { status: 200 })
    }

    if (step.type === 'quiz') {
      let generatedQuiz: LearningQuiz
      try {
        const result = await generateModuleQuiz({
          brief,
          outline: outlineSnapshot,
          moduleIndex: targetModuleIndex,
          existingLessons: targetModule.lessons,
        }, deps)
        generatedQuiz = result.quiz
      } catch (error) {
        await persistModuleStepOutcome(activeDb, {
          courseId: params.courseId,
          moduleId: params.moduleId,
          step: { type: 'quiz' },
          overwrite: parsedBody.data.overwrite,
          includeQuiz: brief.includeQuiz,
          stepStatus: 'failed',
          contentModel: deps?.model || contentTarget.modelLabel,
          now,
        })
        if (error instanceof CourseGenerationError) {
          const status = error.code === 'INVALID_BRIEF' ? 400 : error.code === 'INVALID_OUTPUT' ? 422 : 502
          return NextResponse.json({ error: error.message }, { status })
        }
        return NextResponse.json(
          { error: 'Layanan AI sedang tidak merespons. Coba ulangi kuis ini.' },
          { status: 502 },
        )
      }

      const persisted = await persistModuleStepOutcome(activeDb, {
        courseId: params.courseId,
        moduleId: params.moduleId,
        step: { type: 'quiz', generatedQuiz },
        overwrite: parsedBody.data.overwrite,
        includeQuiz: brief.includeQuiz,
        stepStatus: 'done',
        contentModel: deps?.model || contentTarget.modelLabel,
        now,
      })

      if (persisted.outcome === 'not_found') {
        return NextResponse.json({ error: 'Modul atau kelas sudah dihapus dari draf.' }, { status: 404 })
      }
      if (persisted.outcome === 'conflict') {
        return NextResponse.json(
          { error: 'Kelas sudah diterbitkan atau draf berubah saat AI memproses.' },
          { status: 409 },
        )
      }

      return NextResponse.json({
        module: persisted.module,
        content: persisted.content,
        moduleStatus: persisted.moduleStatus,
        model: deps?.model || contentTarget.modelLabel,
      }, { status: 200 })
    }
  }

  const rateLimitResponse = await enforceAiCourseRateLimit(activeDb, auth.user.id, deps)
  if (rateLimitResponse) return rateLimitResponse

  // Langkah 2: panggil AI DI LUAR transaksi database.
  let generated: Awaited<ReturnType<typeof generateModuleContent>>
  try {
    generated = await generateModuleContent({
      brief,
      outline: outlineSnapshot,
      moduleIndex: targetModuleIndex,
    }, deps)
  } catch (error) {
    await persistModuleGenerationOutcome(activeDb, {
      courseId: params.courseId,
      moduleId: params.moduleId,
      overwrite: parsedBody.data.overwrite,
      status: 'failed',
      contentModel: deps?.model || contentTarget.modelLabel,
      now,
    })

    if (error instanceof CourseGenerationError) {
      const status = error.code === 'INVALID_BRIEF' ? 400 : error.code === 'INVALID_OUTPUT' ? 422 : 502
      return NextResponse.json({ error: error.message }, { status })
    }
    return NextResponse.json(
      { error: 'Layanan AI sedang tidak merespons. Coba ulangi modul ini.' },
      { status: 502 },
    )
  }

  // Langkah 3: kunci draft dengan FOR UPDATE, validasi ulang, dan simpan hasil modul.
  const persisted = await persistModuleGenerationOutcome(activeDb, {
    courseId: params.courseId,
    moduleId: params.moduleId,
    generatedModule: generated.module,
    overwrite: parsedBody.data.overwrite,
    status: 'done',
    contentModel: generated.model,
    now,
  })

  if (persisted.outcome === 'not_found') {
    return NextResponse.json({ error: 'Modul atau kelas sudah dihapus dari draf.' }, { status: 404 })
  }
  if (persisted.outcome === 'conflict') {
    return NextResponse.json(
      { error: 'Kelas sudah diterbitkan atau draf berubah saat AI memproses.' },
      { status: 409 },
    )
  }

  return NextResponse.json({
    module: persisted.module,
    content: persisted.content,
    model: generated.model,
  }, { status: 200 })
}
