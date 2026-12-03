import { randomUUID } from 'node:crypto'
import { z } from 'zod'

import type {
  LearningBlock,
  LearningLesson,
  LearningLessonBrief,
  LearningModule,
  LearningQuiz,
} from '../types'
import { learningContentSchema } from '../validation'

export const CourseBriefSchema = z.object({
  topic: z.string().trim().min(3, 'Topik kelas minimal 3 karakter.').max(200, 'Topik kelas maksimal 200 karakter.'),
  targetAudience: z.string().trim().min(3, 'Target peserta minimal 3 karakter.').max(200, 'Target peserta maksimal 200 karakter.'),
  level: z.enum(['pemula', 'menengah']),
  moduleCount: z.coerce.number().int().min(2, 'Jumlah modul minimal 2.').max(8, 'Jumlah modul maksimal 8.'),
  lessonsPerModule: z.coerce.number().int().min(2, 'Jumlah materi per modul minimal 2.').max(5, 'Jumlah materi per modul maksimal 5.'),
  includeQuiz: z.boolean(),
  includeImageSuggestions: z.boolean().optional().default(true),
  notes: z.string().trim().max(1000, 'Catatan tambahan maksimal 1.000 karakter.').optional().default(''),
})

export type CourseBrief = z.infer<typeof CourseBriefSchema>

export const LessonBriefSchema = z.object({
  objective: z.string().trim().max(300, 'Tujuan belajar maksimal 300 karakter.').default(''),
  keyPoints: z.array(z.string().trim().max(200, 'Poin bahasan maksimal 200 karakter.')).max(10, 'Maksimal 10 poin bahasan.').default([]),
  references: z.string().trim().max(4000, 'Referensi maksimal 4.000 karakter.').optional().default(''),
  length: z.enum(['singkat', 'sedang', 'panjang']).optional().default('sedang'),
})

export type CourseOutlineLesson = {
  title: string
  brief?: LearningLessonBrief
}
export type CourseOutlineModule = {
  title: string
  description: string
  quizEnabled?: boolean
  quizQuestionCount?: number
  lessons: CourseOutlineLesson[]
}
export type CourseOutline = {
  title: string
  slug: string
  summary: string
  modules: CourseOutlineModule[]
}

export const EditableCourseOutlineSchema = z.object({
  title: z.string().trim().min(1, 'Judul kelas wajib diisi.').max(160, 'Judul kelas maksimal 160 karakter.'),
  slug: z.string().trim().min(1, 'Alamat kelas wajib diisi.').max(100, 'Alamat kelas maksimal 100 karakter.'),
  summary: z.string().trim().min(1, 'Ringkasan kelas wajib diisi.').max(1200, 'Ringkasan kelas maksimal 1.200 karakter.'),
  modules: z.array(z.object({
    title: z.string().trim().min(1, 'Judul modul wajib diisi.').max(160, 'Judul modul maksimal 160 karakter.'),
    description: z.string().trim().max(600, 'Deskripsi modul maksimal 600 karakter.').default(''),
    quizEnabled: z.boolean().optional(),
    quizQuestionCount: z.number().int().min(3).max(8).optional(),
    lessons: z.array(z.object({
      title: z.string().trim().min(1, 'Judul materi wajib diisi.').max(160, 'Judul materi maksimal 160 karakter.'),
      brief: LessonBriefSchema.optional(),
    })).min(1, 'Setiap modul minimal memiliki 1 materi.').max(50, 'Maksimal 50 materi per modul.'),
  })).min(1, 'Kerangka minimal memiliki 1 modul.').max(30, 'Maksimal 30 modul per kelas.'),
})

export const CourseOutlineJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'slug', 'summary', 'modules'],
  properties: {
    title: { type: 'string' },
    slug: { type: 'string' },
    summary: { type: 'string' },
    modules: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'description', 'lessons'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          lessons: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['title'],
              properties: {
                title: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
}

export const LessonContentJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['blocks'],
  properties: {
    blocks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'text'],
        properties: {
          type: {
            type: 'string',
            enum: ['heading', 'paragraph', 'callout', 'image_suggestion'],
          },
          text: { type: 'string' },
        },
      },
    },
  },
}

export const QuizContentJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'questions'],
  properties: {
    title: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['prompt', 'options', 'correctIndex', 'explanation'],
        properties: {
          prompt: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
          },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
        },
      },
    },
  },
}

export const ModuleContentJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['lessons', 'quiz'],
  properties: {
    lessons: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['blocks'],
        properties: {
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['type', 'text'],
              properties: {
                type: { type: 'string', enum: ['heading', 'paragraph', 'callout', 'image_suggestion'] },
                text: { type: 'string' },
              },
            },
          },
        },
      },
    },
    quiz: {
      anyOf: [
        {
          type: 'object',
          additionalProperties: false,
          required: ['title', 'questions'],
          properties: {
            title: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['prompt', 'options', 'correctIndex', 'explanation'],
                properties: {
                  prompt: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
              },
            },
          },
        },
        { type: 'null' },
      ],
    },
  },
}

export type CourseGenerationErrorCode = 'INVALID_BRIEF' | 'INVALID_OUTPUT' | 'PROVIDER_UNAVAILABLE'

export class CourseGenerationError extends Error {
  readonly code: CourseGenerationErrorCode

  constructor(code: CourseGenerationErrorCode, message: string) {
    super(message)
    this.name = 'CourseGenerationError'
    this.code = code
  }
}

export function parseJsonObjectSafely(raw: string): unknown {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  return JSON.parse(cleaned) as unknown
}

export function normalizeCourseSlug(rawSlug: string, fallbackTitle: string): string {
  const toSlug = (value: string) => value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/g, '')

  const primary = toSlug(rawSlug)
  if (primary) return primary
  const secondary = toSlug(fallbackTitle)
  return secondary || 'kelas-baru'
}

function unwrapCandidate(raw: unknown, expectedKey: string): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const record = raw as Record<string, unknown>
  if (expectedKey in record) return raw
  for (const wrapperKey of ['data', 'result', 'output', 'outline', 'module']) {
    const candidate = record[wrapperKey]
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate) && expectedKey in candidate) {
      return candidate
    }
  }
  return raw
}

const rawOutlineSchema = z.object({
  title: z.string(),
  slug: z.string().optional().default(''),
  summary: z.string(),
  modules: z.array(z.object({
    title: z.string(),
    description: z.string().optional().default(''),
    lessons: z.array(z.object({
      title: z.string(),
    })),
  })),
})

export function normalizeCourseOutline(raw: unknown, brief: CourseBrief): CourseOutline {
  const parsed = rawOutlineSchema.safeParse(unwrapCandidate(raw, 'modules'))
  if (!parsed.success) {
    throw new Error('Struktur kerangka kelas dari AI tidak lengkap.')
  }

  const title = parsed.data.title.trim().slice(0, 160)
  const summary = parsed.data.summary.trim().slice(0, 1200)
  if (!title || !summary) {
    throw new Error('Judul atau ringkasan kerangka kelas kosong.')
  }

  if (parsed.data.modules.length !== brief.moduleCount) {
    throw new Error(`Jumlah modul kerangka harus ${brief.moduleCount}, diterima ${parsed.data.modules.length}.`)
  }

  const modules: CourseOutlineModule[] = parsed.data.modules.map((mod, idx) => {
    const modTitle = mod.title.trim().slice(0, 160)
    const modDesc = mod.description.trim().slice(0, 600)
    if (!modTitle) {
      throw new Error(`Judul modul ke-${idx + 1} kosong.`)
    }
    if (mod.lessons.length !== brief.lessonsPerModule) {
      throw new Error(`Modul ke-${idx + 1} harus memiliki ${brief.lessonsPerModule} materi, diterima ${mod.lessons.length}.`)
    }
    const lessons = mod.lessons.map((lesson, lessonIdx) => {
      const lessonTitle = lesson.title.trim().slice(0, 160)
      if (!lessonTitle) {
        throw new Error(`Judul materi ke-${lessonIdx + 1} pada modul ke-${idx + 1} kosong.`)
      }
      return { title: lessonTitle }
    })
    return { title: modTitle, description: modDesc, lessons }
  })

  return {
    title,
    slug: normalizeCourseSlug(parsed.data.slug, title),
    summary,
    modules,
  }
}

const rawModuleSchema = z.object({
  lessons: z.array(z.object({
    title: z.string().optional(),
    blocks: z.array(z.record(z.string(), z.unknown())),
  })),
  quiz: z.object({
    title: z.string(),
    questions: z.array(z.object({
      prompt: z.string(),
      options: z.array(z.string()),
      correctIndex: z.number(),
      explanation: z.string(),
    })),
  }).nullable().optional(),
})

const BLOCK_MAX_TEXT: Record<'heading' | 'paragraph' | 'callout', number> = {
  heading: 200,
  paragraph: 10000,
  callout: 3000,
}

export function parseImageSuggestionText(rawText: string): { alt: string; caption: string } | null {
  const cleaned = rawText.trim().replace(/^saran\s+visual(?:\s*ai)?\s*:\s*/i, '').trim()
  if (!cleaned) return null

  const pipeIndex = cleaned.indexOf('|')
  let alt = ''
  let caption = ''

  if (pipeIndex !== -1) {
    alt = cleaned.slice(0, pipeIndex).trim()
    caption = cleaned.slice(pipeIndex + 1).trim()
  } else {
    alt = cleaned
    caption = `Ilustrasi: ${cleaned}`
  }

  const trimmedAlt = alt.slice(0, 300).trim()
  const trimmedCaption = (caption || `Ilustrasi: ${trimmedAlt}`).slice(0, 500).trim()
  if (!trimmedAlt) return null

  return { alt: trimmedAlt, caption: trimmedCaption }
}

const rawLessonOnlySchema = z.object({
  blocks: z.array(z.record(z.string(), z.unknown())),
})

export function normalizeGeneratedLesson(
  raw: unknown,
  outlineLesson: CourseOutlineLesson,
  options?: { includeImageSuggestions?: boolean },
): LearningLesson {
  const unwrapped = unwrapCandidate(raw, 'blocks')
  const parsed = rawLessonOnlySchema.safeParse(unwrapped)
  if (!parsed.success) {
    throw new Error('Struktur materi dari AI tidak sesuai schema.')
  }

  const cleanBlocks: LearningBlock[] = []
  let textBlockCount = 0
  let hasImage = false
  const allowImages = options?.includeImageSuggestions !== false

  for (const rawBlock of parsed.data.blocks) {
    const type = rawBlock.type
    if (typeof rawBlock.text !== 'string') continue
    const textVal = rawBlock.text.trim()
    if (!textVal) continue

    if (type === 'heading' || type === 'paragraph' || type === 'callout') {
      const clippedText = textVal.slice(0, BLOCK_MAX_TEXT[type]).trim()
      if (!clippedText) continue
      cleanBlocks.push({
        id: randomUUID(),
        type,
        text: clippedText,
      })
      textBlockCount += 1
    } else if (type === 'image_suggestion' && allowImages && !hasImage) {
      const parsedImage = parseImageSuggestionText(textVal)
      if (parsedImage) {
        cleanBlocks.push({
          id: randomUUID(),
          type: 'image',
          imageId: '',
          alt: parsedImage.alt,
          caption: parsedImage.caption,
        })
        hasImage = true
      }
    }

    if (cleanBlocks.length === 12) break
  }

  if (textBlockCount < 3) {
    throw new Error(`Materi "${outlineLesson.title}" memiliki kurang dari 3 blok teks yang valid.`)
  }

  return {
    id: randomUUID(),
    title: outlineLesson.title.trim().slice(0, 160),
    blocks: cleanBlocks,
  }
}

const rawQuizOnlySchema = z.object({
  title: z.string(),
  questions: z.array(z.object({
    prompt: z.string(),
    options: z.array(z.string()),
    correctIndex: z.number(),
    explanation: z.string(),
  })),
})

export function normalizeGeneratedQuiz(raw: unknown): LearningQuiz {
  let target = unwrapCandidate(raw, 'questions')
  if (target && typeof target === 'object' && 'quiz' in target && (target as Record<string, unknown>).quiz) {
    target = (target as Record<string, unknown>).quiz
  }
  const parsed = rawQuizOnlySchema.safeParse(target)
  if (!parsed.success) {
    throw new Error('Struktur kuis dari AI tidak sesuai schema.')
  }

  const quizTitle = parsed.data.title.trim().slice(0, 160)
  if (!quizTitle) {
    throw new Error('Judul kuis modul kosong.')
  }
  if (parsed.data.questions.length < 3 || parsed.data.questions.length > 8) {
    throw new Error(`Jumlah soal kuis harus 3–8, diterima ${parsed.data.questions.length}.`)
  }

  const questions = parsed.data.questions.map((question, qIndex) => {
    const prompt = question.prompt.trim().slice(0, 1000).trim()
    const explanation = question.explanation.trim().slice(0, 2000).trim()
    if (!prompt || !explanation) {
      throw new Error(`Pertanyaan atau pembahasan soal ke-${qIndex + 1} kosong.`)
    }
    if (question.options.length !== 4) {
      throw new Error(`Soal ke-${qIndex + 1} harus memiliki tepat 4 opsi.`)
    }
    const normalizedOptions = question.options.map((opt) => opt.trim().slice(0, 500).trim())
    if (normalizedOptions.some((opt) => !opt)) {
      throw new Error(`Ada opsi kosong pada soal ke-${qIndex + 1}.`)
    }
    const uniqueLower = new Set(normalizedOptions.map((opt) => opt.toLowerCase()))
    if (uniqueLower.size !== 4) {
      throw new Error(`Opsi jawaban pada soal ke-${qIndex + 1} tidak boleh duplikat.`)
    }
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 3) {
      throw new Error(`correctIndex soal ke-${qIndex + 1} harus berada di antara 0 dan 3.`)
    }

    return {
      id: randomUUID(),
      prompt,
      options: normalizedOptions,
      correctIndex: question.correctIndex,
      explanation,
    }
  })

  return {
    id: randomUUID(),
    title: quizTitle,
    passingPercent: 70,
    questions,
  }
}

export function normalizeGeneratedModule(
  raw: unknown,
  outlineModule: CourseOutlineModule,
  options: { includeQuiz: boolean; includeImageSuggestions?: boolean },
): LearningModule {
  const parsed = rawModuleSchema.safeParse(unwrapCandidate(raw, 'lessons'))
  if (!parsed.success) {
    throw new Error('Struktur modul dari AI tidak sesuai schema.')
  }

  if (parsed.data.lessons.length !== outlineModule.lessons.length) {
    throw new Error(
      `Jumlah materi modul (${parsed.data.lessons.length}) tidak sama dengan kerangka (${outlineModule.lessons.length}).`,
    )
  }

  const lessons = outlineModule.lessons.map((outlineLesson, lessonIndex) => {
    const rawLesson = parsed.data.lessons[lessonIndex]
    return normalizeGeneratedLesson(rawLesson, outlineLesson, {
      includeImageSuggestions: options.includeImageSuggestions,
    })
  })

  let quiz: LearningModule['quiz'] = null
  if (options.includeQuiz) {
    if (!parsed.data.quiz) {
      throw new Error('Kuis modul wajib disertakan sesuai brief.')
    }
    quiz = normalizeGeneratedQuiz(parsed.data.quiz)
  }

  const normalizedModule: LearningModule = {
    id: randomUUID(),
    title: outlineModule.title.trim().slice(0, 160),
    description: outlineModule.description.trim().slice(0, 600),
    lessons,
    quiz,
  }

  const schemaCheck = learningContentSchema.safeParse({ modules: [normalizedModule] })
  if (!schemaCheck.success) {
    throw new Error(schemaCheck.error.issues[0]?.message ?? 'Modul hasil AI tidak lolos validasi schema kelas.')
  }

  return normalizedModule
}
