import { desc, eq } from 'drizzle-orm'

import type { db as dbType } from '@/db'
import { tryoutExams } from '@/db/schema/tryouts'
import { getTryoutPricing, getTryoutTotalDuration, parseStoredTryoutExam, TRYOUT_ACCESS_TYPES, type TryoutExamInput } from './schema'
import { scoreTryoutContent } from './scoring'

export type ServiceDbClient = typeof dbType

async function resolveDb(client?: ServiceDbClient): Promise<ServiceDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

export type PublicTryoutQuestion = { id: string; prompt: string; questionImageUrl: string | null; options: Array<{ id: string; label: string }>; topicSlug?: string }
export type PublicTryoutSection = {
  id: string
  title: string
  description: string
  durationMinutes: number
  breakDurationMinutes: number
  questions: PublicTryoutQuestion[]
  topicSlug?: string
}
export type PublicTryoutExam = {
  id: string
  slug: string
  title: string
  description: string
  category: string
  accessType: TryoutExamInput['accessType']
  accessTypeLabel: string
  creditPrice: number
  listCreditPrice: number
  promotionActive: boolean
  discountPercentage: number
  discountEndsAt: string | null
  instructions: string
  mode: 'practice' | 'simulation'
  simulationOpensAt: string | null
  simulationClosesAt: string | null
  durationMinutes: number
  passingScore: number
  scoringConfig: TryoutExamInput['scoringConfig']
  attemptLimit: number | null
  shuffleQuestions: boolean
  sectionless: boolean
  questionCount: number
  sections: PublicTryoutSection[]
  updatedAt: string
}

function parseStoredExam(exam: typeof tryoutExams.$inferSelect): TryoutExamInput | null {
  const parsed = parseStoredTryoutExam({
    title: exam.title, slug: exam.slug, description: exam.description, category: exam.category,
    instructions: exam.instructions, accessType: exam.accessType, creditPrice: exam.creditPrice,
    discountCreditPrice: exam.discountCreditPrice,
    discountStartsAt: exam.discountStartsAt?.toISOString() ?? null,
    discountEndsAt: exam.discountEndsAt?.toISOString() ?? null,
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt?.toISOString() ?? null,
    simulationClosesAt: exam.simulationClosesAt?.toISOString() ?? null,
    durationMinutes: exam.durationMinutes, passingScore: exam.passingScore,
    scoringConfig: exam.scoringConfig,
    attemptLimit: exam.attemptLimit,
    shuffleQuestions: exam.shuffleQuestions, status: exam.status, content: exam.content,
  })
  return parsed.success ? parsed.data : null
}

function toPublicExam(exam: typeof tryoutExams.$inferSelect): PublicTryoutExam | null {
  const parsed = parseStoredExam(exam)
  if (!parsed) return null
  const pricing = getTryoutPricing(exam)
  const sections = parsed.content.map((section) => ({
    id: section.id,
    title: section.title,
    description: section.description,
    durationMinutes: section.durationMinutes,
    breakDurationMinutes: section.breakDurationMinutes,
    topicSlug: section.topicSlug,
    questions: section.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      questionImageUrl: question.questionImageId ? `/api/tryouts/images/${question.questionImageId}` : null,
      options: question.options.map(({ id, label }) => ({ id, label })),
      topicSlug: question.topicSlug,
    })),
  }))
  return {
    id: exam.id, slug: exam.slug, title: exam.title, description: exam.description, category: parsed.category,
    accessType: parsed.accessType,
    accessTypeLabel: TRYOUT_ACCESS_TYPES.find((item) => item.value === parsed.accessType)?.label ?? 'Eksklusif Kredit',
    creditPrice: pricing.effectiveCreditPrice,
    listCreditPrice: pricing.listCreditPrice,
    promotionActive: pricing.promotionActive,
    discountPercentage: pricing.discountPercentage,
    discountEndsAt: pricing.discountEndsAt?.toISOString() ?? null,
    instructions: exam.instructions,
    mode: parsed.mode,
    simulationOpensAt: parsed.simulationOpensAt,
    simulationClosesAt: parsed.simulationClosesAt,
    durationMinutes: getTryoutTotalDuration(parsed.content), passingScore: exam.passingScore,
    scoringConfig: parsed.scoringConfig,
    attemptLimit: exam.attemptLimit,
    shuffleQuestions: exam.shuffleQuestions,
    sectionless: parsed.content.length === 1 && parsed.content[0]!.sectionless === true,
    questionCount: sections.reduce((total, section) => total + section.questions.length, 0),
    sections, updatedAt: exam.updatedAt.toISOString(),
  }
}

export async function listPublishedTryouts(client?: ServiceDbClient): Promise<PublicTryoutExam[]> {
  try {
    const database = await resolveDb(client)
    const exams = await database.select().from(tryoutExams).where(eq(tryoutExams.status, 'published')).orderBy(desc(tryoutExams.publishedAt), desc(tryoutExams.updatedAt))
    return exams.map(toPublicExam).filter((exam): exam is PublicTryoutExam => Boolean(exam))
  } catch (error) {
    console.error('[tryout] gagal membaca daftar tryout', error)
    return []
  }
}

export async function getPublishedTryout(slug: string, client?: ServiceDbClient): Promise<PublicTryoutExam | null> {
  try {
    const database = await resolveDb(client)
    const [exam] = await database.select().from(tryoutExams).where(eq(tryoutExams.slug, slug)).limit(1)
    return exam?.status === 'published' ? toPublicExam(exam) : null
  } catch (error) {
    console.error('[tryout] gagal membaca tryout', error)
    return null
  }
}

export function scoreTryout(exam: typeof tryoutExams.$inferSelect, answers: Record<string, string>) {
  const parsed = parseStoredExam(exam)
  if (!parsed) return null
  return scoreTryoutContent(parsed.content, exam.passingScore, answers, exam.scoringConfig)
}
