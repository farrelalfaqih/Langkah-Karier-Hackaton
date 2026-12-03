import { getAIClient as getAIAdapter, type AIAdapter } from '@/lib/ai'

import type { LearningLesson, LearningModule, LearningQuiz } from '../types'
import {
  getAiCourseMaxTokens,
  resolveCourseResponseMode,
  resolveCourseStageTarget,
} from './config'
import {
  COURSE_AI_SYSTEM_PROMPT,
  buildCourseOutlinePrompt,
  buildCourseOutlineRepairPrompt,
  buildLessonContentPrompt,
  buildLessonContentRepairPrompt,
  buildModuleContentPrompt,
  buildModuleContentRepairPrompt,
  buildModuleQuizPrompt,
  buildModuleQuizRepairPrompt,
} from './prompts'
import {
  CourseBriefSchema,
  CourseGenerationError,
  CourseOutlineJsonSchema,
  LessonContentJsonSchema,
  ModuleContentJsonSchema,
  QuizContentJsonSchema,
  normalizeCourseOutline,
  normalizeGeneratedLesson,
  normalizeGeneratedModule,
  normalizeGeneratedQuiz,
  parseJsonObjectSafely,
  type CourseBrief,
  type CourseOutline,
} from './schemas'

export interface CourseGenerationDeps {
  adapter?: AIAdapter
  now?: () => Date
  provider?: string
  model?: string
  maxCompletionTokens?: number
}

const SAFE_PROVIDER_ERROR_MESSAGE = 'Layanan AI sedang tidak merespons. Coba ulangi modul ini.'
const SAFE_INVALID_OUTPUT_MESSAGE = 'Hasil AI belum memenuhi format kelas yang aman. Coba ulangi proses ini.'

function logCourseGeneration(info: {
  stage: 'outline' | 'content'
  model: string
  durationMs: number
  errorCode?: string
}): void {
  console.info(JSON.stringify({
    event: 'learning_ai_generation',
    stage: info.stage,
    model: info.model,
    durationMs: info.durationMs,
    ...(info.errorCode ? { errorCode: info.errorCode } : {}),
  }))
}

async function callAdapterSafely(
  adapter: AIAdapter,
  request: Parameters<AIAdapter['analyze']>[0],
): Promise<string> {
  try {
    return await adapter.analyze(request)
  } catch {
    throw new CourseGenerationError('PROVIDER_UNAVAILABLE', SAFE_PROVIDER_ERROR_MESSAGE)
  }
}

export async function generateCourseOutline(
  rawBrief: CourseBrief,
  deps?: CourseGenerationDeps,
): Promise<{ outline: CourseOutline; model: string }> {
  const briefParsed = CourseBriefSchema.safeParse(rawBrief)
  if (!briefParsed.success) {
    throw new CourseGenerationError(
      'INVALID_BRIEF',
      briefParsed.error.issues[0]?.message ?? 'Brief kelas tidak valid.',
    )
  }
  const brief = briefParsed.data

  const target = resolveCourseStageTarget('outline')
  const provider = deps?.provider ?? target.provider
  const model = deps?.model ?? target.model
  const modelLabel = model || provider || target.modelLabel
  const maxCompletionTokens = deps?.maxCompletionTokens ?? getAiCourseMaxTokens()
  const now = deps?.now ?? (() => new Date())
  const startMs = now().getTime()

  let adapter: AIAdapter
  try {
    adapter = deps?.adapter ?? getAIAdapter(provider)
  } catch {
    logCourseGeneration({
      stage: 'outline',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'PROVIDER_UNAVAILABLE',
    })
    throw new CourseGenerationError('PROVIDER_UNAVAILABLE', SAFE_PROVIDER_ERROR_MESSAGE)
  }

  const responseMode = resolveCourseResponseMode(provider)
  let rawText: string
  try {
    rawText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildCourseOutlinePrompt(brief),
      jsonSchema: CourseOutlineJsonSchema,
      schemaName: 'learning_course_outline_v1',
      maxCompletionTokens,
      model,
      responseMode,
      reasoningEffort: 'medium',
    })
  } catch (error) {
    logCourseGeneration({
      stage: 'outline',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: error instanceof CourseGenerationError ? error.code : 'PROVIDER_UNAVAILABLE',
    })
    throw error
  }

  let firstFailureReason = ''
  try {
    const parsed = parseJsonObjectSafely(rawText)
    const outline = normalizeCourseOutline(parsed, brief)
    logCourseGeneration({
      stage: 'outline',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { outline, model: modelLabel }
  } catch (error) {
    firstFailureReason = error instanceof Error ? error.message : 'Format JSON kerangka tidak valid.'
  }

  // Satu kali percobaan perbaikan jika JSON/validasi awal gagal.
  try {
    const repairedText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildCourseOutlineRepairPrompt({
        brief,
        previousOutput: rawText,
        errorMessage: firstFailureReason,
      }),
      jsonSchema: CourseOutlineJsonSchema,
      schemaName: 'learning_course_outline_repair_v1',
      maxCompletionTokens,
      model,
      responseMode: 'json_object',
      reasoningEffort: 'medium',
    })

    const repairedParsed = parseJsonObjectSafely(repairedText)
    const outline = normalizeCourseOutline(repairedParsed, brief)
    logCourseGeneration({
      stage: 'outline',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { outline, model: modelLabel }
  } catch (error) {
    if (error instanceof CourseGenerationError && error.code === 'PROVIDER_UNAVAILABLE') {
      logCourseGeneration({
        stage: 'outline',
        model: modelLabel,
        durationMs: Math.max(0, now().getTime() - startMs),
        errorCode: 'PROVIDER_UNAVAILABLE',
      })
      throw error
    }
    logCourseGeneration({
      stage: 'outline',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'INVALID_OUTPUT',
    })
    throw new CourseGenerationError('INVALID_OUTPUT', SAFE_INVALID_OUTPUT_MESSAGE)
  }
}

export async function generateModuleContent(
  input: { brief: CourseBrief; outline: CourseOutline; moduleIndex: number },
  deps?: CourseGenerationDeps,
): Promise<{ module: LearningModule; model: string }> {
  const briefParsed = CourseBriefSchema.safeParse(input.brief)
  if (!briefParsed.success) {
    throw new CourseGenerationError(
      'INVALID_BRIEF',
      briefParsed.error.issues[0]?.message ?? 'Brief kelas tidak valid.',
    )
  }
  const brief = briefParsed.data

  const outlineModule = input.outline.modules[input.moduleIndex]
  if (!outlineModule) {
    throw new CourseGenerationError('INVALID_BRIEF', 'Modul kerangka yang dipilih tidak ditemukan.')
  }

  const target = resolveCourseStageTarget('content')
  const provider = deps?.provider ?? target.provider
  const model = deps?.model ?? target.model
  const modelLabel = model || provider || target.modelLabel
  const maxCompletionTokens = deps?.maxCompletionTokens ?? getAiCourseMaxTokens()
  const now = deps?.now ?? (() => new Date())
  const startMs = now().getTime()

  let adapter: AIAdapter
  try {
    adapter = deps?.adapter ?? getAIAdapter(provider)
  } catch {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'PROVIDER_UNAVAILABLE',
    })
    throw new CourseGenerationError('PROVIDER_UNAVAILABLE', SAFE_PROVIDER_ERROR_MESSAGE)
  }

  const responseMode = resolveCourseResponseMode(provider)
  let rawText: string
  try {
    rawText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildModuleContentPrompt({
        brief,
        outline: input.outline,
        moduleIndex: input.moduleIndex,
      }),
      jsonSchema: ModuleContentJsonSchema,
      schemaName: 'learning_module_content_v1',
      maxCompletionTokens,
      model,
      responseMode,
      reasoningEffort: 'medium',
    })
  } catch (error) {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: error instanceof CourseGenerationError ? error.code : 'PROVIDER_UNAVAILABLE',
    })
    throw error
  }

  let firstFailureReason = ''
  try {
    const parsed = parseJsonObjectSafely(rawText)
    const generatedModule = normalizeGeneratedModule(parsed, outlineModule, {
      includeQuiz: brief.includeQuiz,
      includeImageSuggestions: brief.includeImageSuggestions,
    })
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { module: generatedModule, model: modelLabel }
  } catch (error) {
    firstFailureReason = error instanceof Error ? error.message : 'Format JSON modul tidak valid.'
  }

  // Satu kali percobaan perbaikan jika JSON/validasi awal gagal.
  try {
    const repairedText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildModuleContentRepairPrompt({
        expectedLessonCount: outlineModule.lessons.length,
        includeQuiz: brief.includeQuiz,
        previousOutput: rawText,
        errorMessage: firstFailureReason,
      }),
      jsonSchema: ModuleContentJsonSchema,
      schemaName: 'learning_module_content_repair_v1',
      maxCompletionTokens,
      model,
      responseMode: 'json_object',
      reasoningEffort: 'medium',
    })

    const repairedParsed = parseJsonObjectSafely(repairedText)
    const generatedModule = normalizeGeneratedModule(repairedParsed, outlineModule, {
      includeQuiz: brief.includeQuiz,
      includeImageSuggestions: brief.includeImageSuggestions,
    })
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { module: generatedModule, model: modelLabel }
  } catch (error) {
    if (error instanceof CourseGenerationError && error.code === 'PROVIDER_UNAVAILABLE') {
      logCourseGeneration({
        stage: 'content',
        model: modelLabel,
        durationMs: Math.max(0, now().getTime() - startMs),
        errorCode: 'PROVIDER_UNAVAILABLE',
      })
      throw error
    }
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'INVALID_OUTPUT',
    })
    throw new CourseGenerationError('INVALID_OUTPUT', SAFE_INVALID_OUTPUT_MESSAGE)
  }
}

export async function generateLessonContent(
  input: {
    brief: CourseBrief
    outline: CourseOutline
    moduleIndex: number
    lessonIndex: number
  },
  deps?: CourseGenerationDeps,
): Promise<{ lesson: LearningLesson; model: string }> {
  const briefParsed = CourseBriefSchema.safeParse(input.brief)
  if (!briefParsed.success) {
    throw new CourseGenerationError(
      'INVALID_BRIEF',
      briefParsed.error.issues[0]?.message ?? 'Brief kelas tidak valid.',
    )
  }
  const brief = briefParsed.data

  const outlineModule = input.outline.modules[input.moduleIndex]
  if (!outlineModule) {
    throw new CourseGenerationError('INVALID_BRIEF', 'Modul kerangka yang dipilih tidak ditemukan.')
  }
  const outlineLesson = outlineModule.lessons[input.lessonIndex]
  if (!outlineLesson) {
    throw new CourseGenerationError('INVALID_BRIEF', 'Materi kerangka yang dipilih tidak ditemukan.')
  }

  const target = resolveCourseStageTarget('content')
  const provider = deps?.provider ?? target.provider
  const model = deps?.model ?? target.model
  const modelLabel = model || provider || target.modelLabel
  const maxCompletionTokens = deps?.maxCompletionTokens ?? getAiCourseMaxTokens()
  const now = deps?.now ?? (() => new Date())
  const startMs = now().getTime()

  let adapter: AIAdapter
  try {
    adapter = deps?.adapter ?? getAIAdapter(provider)
  } catch {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'PROVIDER_UNAVAILABLE',
    })
    throw new CourseGenerationError('PROVIDER_UNAVAILABLE', SAFE_PROVIDER_ERROR_MESSAGE)
  }

  const responseMode = resolveCourseResponseMode(provider)
  let rawText: string
  try {
    rawText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildLessonContentPrompt({
        brief,
        outline: input.outline,
        moduleIndex: input.moduleIndex,
        lessonIndex: input.lessonIndex,
      }),
      jsonSchema: LessonContentJsonSchema,
      schemaName: 'learning_lesson_content_v1',
      maxCompletionTokens,
      model,
      responseMode,
      reasoningEffort: 'medium',
    })
  } catch (error) {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: error instanceof CourseGenerationError ? error.code : 'PROVIDER_UNAVAILABLE',
    })
    throw error
  }

  let firstFailureReason = ''
  try {
    const parsed = parseJsonObjectSafely(rawText)
    const generatedLesson = normalizeGeneratedLesson(parsed, outlineLesson, {
      includeImageSuggestions: brief.includeImageSuggestions,
    })
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { lesson: generatedLesson, model: modelLabel }
  } catch (error) {
    firstFailureReason = error instanceof Error ? error.message : 'Format JSON materi tidak valid.'
  }

  // 1x repair
  try {
    const repairedText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildLessonContentRepairPrompt({
        lessonTitle: outlineLesson.title,
        includeImageSuggestions: brief.includeImageSuggestions,
        previousOutput: rawText,
        errorMessage: firstFailureReason,
      }),
      jsonSchema: LessonContentJsonSchema,
      schemaName: 'learning_lesson_content_repair_v1',
      maxCompletionTokens,
      model,
      responseMode: 'json_object',
      reasoningEffort: 'medium',
    })

    const repairedParsed = parseJsonObjectSafely(repairedText)
    const generatedLesson = normalizeGeneratedLesson(repairedParsed, outlineLesson, {
      includeImageSuggestions: brief.includeImageSuggestions,
    })
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { lesson: generatedLesson, model: modelLabel }
  } catch (error) {
    if (error instanceof CourseGenerationError && error.code === 'PROVIDER_UNAVAILABLE') {
      logCourseGeneration({
        stage: 'content',
        model: modelLabel,
        durationMs: Math.max(0, now().getTime() - startMs),
        errorCode: 'PROVIDER_UNAVAILABLE',
      })
      throw error
    }
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'INVALID_OUTPUT',
    })
    throw new CourseGenerationError('INVALID_OUTPUT', SAFE_INVALID_OUTPUT_MESSAGE)
  }
}

export async function generateModuleQuiz(
  input: {
    brief: CourseBrief
    outline: CourseOutline
    moduleIndex: number
    existingLessons?: LearningLesson[]
  },
  deps?: CourseGenerationDeps,
): Promise<{ quiz: LearningQuiz; model: string }> {
  const briefParsed = CourseBriefSchema.safeParse(input.brief)
  if (!briefParsed.success) {
    throw new CourseGenerationError(
      'INVALID_BRIEF',
      briefParsed.error.issues[0]?.message ?? 'Brief kelas tidak valid.',
    )
  }
  const brief = briefParsed.data

  const outlineModule = input.outline.modules[input.moduleIndex]
  if (!outlineModule) {
    throw new CourseGenerationError('INVALID_BRIEF', 'Modul kerangka yang dipilih tidak ditemukan.')
  }

  const target = resolveCourseStageTarget('content')
  const provider = deps?.provider ?? target.provider
  const model = deps?.model ?? target.model
  const modelLabel = model || provider || target.modelLabel
  const maxCompletionTokens = deps?.maxCompletionTokens ?? getAiCourseMaxTokens()
  const now = deps?.now ?? (() => new Date())
  const startMs = now().getTime()

  let adapter: AIAdapter
  try {
    adapter = deps?.adapter ?? getAIAdapter(provider)
  } catch {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'PROVIDER_UNAVAILABLE',
    })
    throw new CourseGenerationError('PROVIDER_UNAVAILABLE', SAFE_PROVIDER_ERROR_MESSAGE)
  }

  const lessonSummaries = input.existingLessons?.map((lesson) => {
    const keyPoints = lesson.blocks
      .filter((b) => b.type === 'heading' || b.type === 'callout' || b.type === 'paragraph')
      .map((b) => ('text' in b ? b.text : ''))
      .join('\n')
      .slice(0, 4000)
    return {
      title: lesson.title,
      objective: lesson.brief?.objective || undefined,
      keyPoints,
    }
  })

  const responseMode = resolveCourseResponseMode(provider)
  let rawText: string
  try {
    rawText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildModuleQuizPrompt({
        brief,
        outline: input.outline,
        moduleIndex: input.moduleIndex,
        lessonSummaries,
      }),
      jsonSchema: QuizContentJsonSchema,
      schemaName: 'learning_module_quiz_v1',
      maxCompletionTokens,
      model,
      responseMode,
      reasoningEffort: 'medium',
    })
  } catch (error) {
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: error instanceof CourseGenerationError ? error.code : 'PROVIDER_UNAVAILABLE',
    })
    throw error
  }

  let firstFailureReason = ''
  try {
    const parsed = parseJsonObjectSafely(rawText)
    const generatedQuiz = normalizeGeneratedQuiz(parsed)
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { quiz: generatedQuiz, model: modelLabel }
  } catch (error) {
    firstFailureReason = error instanceof Error ? error.message : 'Format JSON kuis tidak valid.'
  }

  // 1x repair
  try {
    const repairedText = await callAdapterSafely(adapter, {
      systemPrompt: COURSE_AI_SYSTEM_PROMPT,
      userPrompt: buildModuleQuizRepairPrompt({
        previousOutput: rawText,
        errorMessage: firstFailureReason,
      }),
      jsonSchema: QuizContentJsonSchema,
      schemaName: 'learning_module_quiz_repair_v1',
      maxCompletionTokens,
      model,
      responseMode: 'json_object',
      reasoningEffort: 'medium',
    })

    const repairedParsed = parseJsonObjectSafely(repairedText)
    const generatedQuiz = normalizeGeneratedQuiz(repairedParsed)
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
    })
    return { quiz: generatedQuiz, model: modelLabel }
  } catch (error) {
    if (error instanceof CourseGenerationError && error.code === 'PROVIDER_UNAVAILABLE') {
      logCourseGeneration({
        stage: 'content',
        model: modelLabel,
        durationMs: Math.max(0, now().getTime() - startMs),
        errorCode: 'PROVIDER_UNAVAILABLE',
      })
      throw error
    }
    logCourseGeneration({
      stage: 'content',
      model: modelLabel,
      durationMs: Math.max(0, now().getTime() - startMs),
      errorCode: 'INVALID_OUTPUT',
    })
    throw new CourseGenerationError('INVALID_OUTPUT', SAFE_INVALID_OUTPUT_MESSAGE)
  }
}
