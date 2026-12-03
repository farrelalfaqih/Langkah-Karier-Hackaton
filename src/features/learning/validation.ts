import { z } from 'zod'

import type {
  LearningBlock,
  LearningContent,
  LearningCourseMetadata,
  LearningLesson,
  LearningQuiz,
  LearningReviewStatus,
  PublicLearningContent,
} from './types'

const id = z.uuid()
const text = (max: number) => z.string().trim().min(1).max(max)

const blockSchema = z.discriminatedUnion('type', [
  z.object({ id, type: z.literal('paragraph'), text: z.string().trim().max(10000) }),
  z.object({ id, type: z.literal('heading'), text: z.string().trim().max(200) }),
  z.object({ id, type: z.literal('callout'), text: z.string().trim().max(3000) }),
  z.object({ id, type: z.literal('image'), imageId: z.union([id, z.literal('')]), caption: z.string().trim().max(500), alt: z.string().trim().max(300) }),
  z.object({ id, type: z.literal('youtube'), videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/).or(z.literal('')), caption: z.string().trim().max(500) }),
])

const questionSchema = z.object({
  id,
  prompt: z.string().trim().max(1000),
  options: z.array(z.string().trim().max(500)).min(2).max(5),
  correctIndex: z.number().int().min(0).max(4),
  explanation: z.string().trim().max(2000),
}).refine((question) => question.correctIndex < question.options.length, { message: 'Jawaban benar tidak sesuai pilihan.' })

export const reviewStatusSchema = z.enum(['empty', 'ai_draft', 'manual_draft', 'reviewed', 'needs_review'])

export const lessonBriefSchema = z.object({
  objective: z.string().trim().max(300),
  keyPoints: z.array(z.string().trim().max(200)).max(10),
  references: z.string().trim().max(4000).optional(),
  length: z.enum(['singkat', 'sedang', 'panjang']).optional(),
})

export const learningGenerationSchema = z.object({
  source: z.enum(['ai', 'manual']),
  outlineModel: z.string().trim().min(1).max(160),
  contentModel: z.string().trim().min(1).max(160),
  createdAt: z.string().trim().min(1).max(80),
  modules: z.record(z.uuid(), z.enum(['pending', 'done', 'failed'])),
  lessons: z.record(z.string(), z.object({
    model: z.string().trim().min(1).max(160),
    generatedAt: z.string().trim().min(1).max(80),
  })).optional(),
})

export const learningContentSchema = z.object({
  modules: z.array(z.object({
    id,
    title: text(160),
    description: z.string().trim().max(600),
    quizEnabled: z.boolean().optional(),
    quizQuestionCount: z.number().int().min(3).max(8).optional(),
    lessons: z.array(z.object({
      id,
      title: text(160),
      brief: lessonBriefSchema.optional(),
      status: reviewStatusSchema.optional(),
      blocks: z.array(blockSchema).max(100),
    })).max(50),
    quiz: z.object({
      id,
      title: text(160),
      passingPercent: z.number().int().min(0).max(100),
      status: reviewStatusSchema.optional(),
      questions: z.array(questionSchema).max(50),
    }).nullable(),
  })).max(30),
  generation: learningGenerationSchema.optional(),
}).superRefine((content, context) => {
  const ids = new Set<string>()
  for (const module of content.modules) {
    for (const itemId of [module.id, ...module.lessons.flatMap((lesson) => [lesson.id, ...lesson.blocks.map((block) => block.id)]), ...(module.quiz ? [module.quiz.id, ...module.quiz.questions.map((question) => question.id)] : [])]) {
      if (ids.has(itemId)) context.addIssue({ code: 'custom', message: 'Ada ID materi atau kuis yang berulang.' })
      ids.add(itemId)
    }
  }
})

export const courseFormSchema = z.object({
  categoryId: z.uuid().nullable(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.').max(100),
  title: text(160),
  summary: text(1200),
  targetAudience: z.string().trim().max(200).optional(),
  level: z.enum(['pemula', 'menengah']).optional(),
  styleNotes: z.string().trim().max(1000).optional(),
  content: learningContentSchema,
})

export function versionedLearningContent(content: LearningContent, metadata: LearningCourseMetadata): LearningContent {
  const cleanMetadata: LearningCourseMetadata = {
    slug: metadata.slug,
    title: metadata.title,
    summary: metadata.summary,
    categoryId: metadata.categoryId,
    ...(metadata.targetAudience?.trim() ? { targetAudience: metadata.targetAudience.trim().slice(0, 200) } : {}),
    ...(metadata.level ? { level: metadata.level } : {}),
    ...(metadata.styleNotes?.trim() ? { styleNotes: metadata.styleNotes.trim().slice(0, 1000) } : {}),
  }
  return {
    modules: content.modules,
    metadata: cleanMetadata,
    ...(content.generation ? { generation: content.generation } : {}),
  }
}

export function learningCourseMetadata(content: LearningContent, fallback: LearningCourseMetadata): LearningCourseMetadata {
  return content.metadata ?? fallback
}

export function referencedLearningImageIds(contents: LearningContent[]): Set<string> {
  return new Set(contents.flatMap((content) => content.modules.flatMap((module) =>
    module.lessons.flatMap((lesson) => lesson.blocks.flatMap((block) =>
      block.type === 'image' && block.imageId ? [block.imageId] : [])))))
}

const NEEDS_CHECK_REGEX = /\[PERLU\s+CEK\]/gi

export function countNeedsCheckMarkers(blocks: LearningBlock[]): number {
  let count = 0
  for (const block of blocks) {
    if ('text' in block && block.text) {
      count += block.text.match(NEEDS_CHECK_REGEX)?.length ?? 0
    } else if (block.type === 'image') {
      if (block.alt) count += block.alt.match(NEEDS_CHECK_REGEX)?.length ?? 0
      if (block.caption) count += block.caption.match(NEEDS_CHECK_REGEX)?.length ?? 0
    } else if (block.type === 'youtube' && block.caption) {
      count += block.caption.match(NEEDS_CHECK_REGEX)?.length ?? 0
    }
  }
  return count
}

export function resolveEffectiveLessonStatus(lesson: LearningLesson): LearningReviewStatus {
  if (lesson.status) return lesson.status
  return lesson.blocks.length > 0 ? 'reviewed' : 'empty'
}

export function resolveEffectiveQuizStatus(quiz: LearningQuiz): LearningReviewStatus {
  if (quiz.status) return quiz.status
  return quiz.questions.length > 0 ? 'reviewed' : 'empty'
}

export function getPublicationIssues(content: LearningContent): string[] {
  const issues: string[] = []
  if (!content.modules.length) {
    issues.push('Tambahkan minimal satu modul sebelum menerbitkan kelas.')
    return issues
  }
  for (const module of content.modules) {
    if (!module.lessons.length) {
      issues.push(`Modul "${module.title}" belum memiliki materi.`)
      continue
    }
    for (const lesson of module.lessons) {
      if (!lesson.blocks.length) {
        issues.push(`Materi "${lesson.title}" masih kosong.`)
        continue
      }
      for (const block of lesson.blocks) {
        if ('text' in block && !block.text) issues.push(`Ada bagian teks kosong di materi "${lesson.title}".`)
        if (block.type === 'image' && (!block.imageId || !block.alt || !block.caption)) issues.push(`Lengkapi gambar dan keterangannya di materi "${lesson.title}".`)
        if (block.type === 'youtube' && (!block.videoId || !block.caption)) issues.push(`Lengkapi tautan YouTube dan keterangannya di materi "${lesson.title}".`)
      }
      if (countNeedsCheckMarkers(lesson.blocks) > 0) {
        issues.push(`Materi "${lesson.title}" masih memiliki penanda [PERLU CEK] yang belum diselesaikan.`)
      }
      if (resolveEffectiveLessonStatus(lesson) !== 'reviewed') {
        issues.push(`Materi "${lesson.title}" belum ditandai sudah direview.`)
      }
    }
    if (module.quizEnabled === true && !module.quiz) {
      issues.push(`Modul "${module.title}" mewajibkan kuis, tetapi kuis belum dibuat.`)
    }
    if (module.quiz) {
      if (!module.quiz.questions.length || module.quiz.questions.some((question) => !question.prompt || !question.explanation || question.options.some((option) => !option))) {
        issues.push(`Lengkapi pertanyaan dan pembahasan kuis pada modul "${module.title}".`)
      } else if (resolveEffectiveQuizStatus(module.quiz) !== 'reviewed') {
        issues.push(`Kuis pada modul "${module.title}" belum ditandai sudah direview.`)
      }
    }
  }
  return issues
}

export function getPublicationError(content: LearningContent): string | null {
  return getPublicationIssues(content)[0] ?? null
}

export function publicLearningContent(content: LearningContent): PublicLearningContent {
  return { modules: content.modules.map((module) => ({
    id: module.id,
    title: module.title,
    description: module.description,
    lessons: module.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      blocks: lesson.blocks,
    })),
    quiz: module.quiz ? {
      id: module.quiz.id,
      title: module.quiz.title,
      passingPercent: module.quiz.passingPercent,
      questions: module.quiz.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
    } : null,
  })) }
}

export function parseYouTubeId(value: string): string | null {
  try {
    const url = new URL(value.trim())
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    let id = ''
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0] ?? ''
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      id = url.pathname === '/watch' ? url.searchParams.get('v') ?? '' : /^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split('/')[2] ?? '' : ''
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch { return null }
}
