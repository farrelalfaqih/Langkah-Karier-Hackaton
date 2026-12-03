import { and, asc, count, eq, inArray, ne } from 'drizzle-orm'

import type { db as dbType } from '@/db'
import {
  tryoutAttempts,
  tryoutCategories,
  tryoutCategoryTopics,
  tryoutExamQuestions,
  tryoutExamSections,
  tryoutExams,
  tryoutQuestionOptions,
  tryoutQuestions,
  tryoutTopics,
} from '@/db/schema/tryouts'
import { getTryoutTotalDuration, parseStoredTryoutExam, TryoutExamInputSchema, type TryoutExamInput, type TryoutQuestionSaveInput } from './schema'
import { mergeSavedTryoutQuestion } from './question-save'
import { normalizeSkdExamInput } from './skd-admin'
import { validateSkdPublish } from './skd-validation'

export type AdminDbClient = typeof dbType

async function resolveDb(client?: AdminDbClient): Promise<AdminDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

export type AdminQuestionBankItem = TryoutExamInput['content'][number]['questions'][number] & {
  topicName: string
  linkedExamIds: string[]
}

type TryoutTransaction = Parameters<Parameters<AdminDbClient['transaction']>[0]>[0]

export type TryoutAdminErrorCode =
  | 'CATEGORY_NOT_FOUND'
  | 'TOPIC_NOT_ALLOWED'
  | 'EXAM_NOT_FOUND'
  | 'QUESTION_SHARED'
  | 'INVALID_QUESTION_SAVE'
  | 'SKD_VALIDATION'
  | 'SIMULATION_LOCKED'

export class TryoutAdminError extends Error {
  constructor(public readonly code: TryoutAdminErrorCode, message: string) {
    super(message)
    this.name = 'TryoutAdminError'
  }
}

export async function listRankedAttemptCounts(examIds: string[], client?: AdminDbClient): Promise<Map<string, number>> {
  if (examIds.length === 0) return new Map()
  const database = await resolveDb(client)
  const rows = await database
    .select({
      examId: tryoutAttempts.examId,
      value: count(),
    })
    .from(tryoutAttempts)
    .where(and(inArray(tryoutAttempts.examId, examIds), eq(tryoutAttempts.isRanked, true)))
    .groupBy(tryoutAttempts.examId)
  return new Map(rows.map((row) => [row.examId, Number(row.value)]))
}

export async function listExamAttemptCounts(examIds: string[], client?: AdminDbClient): Promise<Map<string, number>> {
  if (examIds.length === 0) return new Map()
  const database = await resolveDb(client)
  const rows = await database
    .select({
      examId: tryoutAttempts.examId,
      value: count(),
    })
    .from(tryoutAttempts)
    .where(inArray(tryoutAttempts.examId, examIds))
    .groupBy(tryoutAttempts.examId)
  return new Map(rows.map((row) => [row.examId, Number(row.value)]))
}

async function resolveCategory(tx: TryoutTransaction, name: TryoutExamInput['category']) {
  const [category] = await tx.select({ id: tryoutCategories.id })
    .from(tryoutCategories)
    .where(and(eq(tryoutCategories.name, name), eq(tryoutCategories.isActive, true)))
    .limit(1)
  if (!category) throw new TryoutAdminError('CATEGORY_NOT_FOUND', 'Kategori tryout belum tersedia di database.')
  return category
}

async function resolveTopic(tx: TryoutTransaction, categoryId: string, slug: string) {
  const [topic] = await tx.select({ id: tryoutTopics.id })
    .from(tryoutCategoryTopics)
    .innerJoin(tryoutTopics, eq(tryoutCategoryTopics.topicId, tryoutTopics.id))
    .where(and(
      eq(tryoutCategoryTopics.categoryId, categoryId),
      eq(tryoutTopics.slug, slug),
      eq(tryoutTopics.isActive, true),
    ))
    .limit(1)
  if (!topic) throw new TryoutAdminError('TOPIC_NOT_ALLOWED', 'Materi soal tidak sesuai dengan kategori paket.')
  return topic
}

async function syncExamStructure(
  tx: TryoutTransaction,
  examId: string,
  categoryId: string,
  input: TryoutExamInput,
  authorId: string | null,
) {
  const otherUsage = new Set<string>()
  for (const question of input.content.flatMap((section) => section.questions)) {
    const [otherLink] = await tx.select({ questionId: tryoutExamQuestions.questionId })
      .from(tryoutExamQuestions)
      .where(and(eq(tryoutExamQuestions.questionId, question.id), ne(tryoutExamQuestions.examId, examId)))
      .limit(1)
    if (otherLink) otherUsage.add(question.id)
  }

  await tx.delete(tryoutExamQuestions).where(eq(tryoutExamQuestions.examId, examId))
  await tx.delete(tryoutExamSections).where(eq(tryoutExamSections.examId, examId))

  for (const [sectionPosition, section] of input.content.entries()) {
    await tx.insert(tryoutExamSections).values({
      id: section.id,
      examId,
      title: section.title,
      description: section.description,
      durationMinutes: section.durationMinutes,
      breakDurationMinutes: section.breakDurationMinutes,
      position: sectionPosition,
    })

    for (const [questionPosition, question] of section.questions.entries()) {
      const [existingQuestion] = await tx.select({
        id: tryoutQuestions.id,
        topicSlug: tryoutTopics.slug,
        subtopicSlug: tryoutQuestions.subtopicSlug,
        questionType: tryoutQuestions.questionType,
        prompt: tryoutQuestions.prompt,
        questionImageId: tryoutQuestions.questionImageId,
        explanation: tryoutQuestions.explanation,
        explanationImageId: tryoutQuestions.explanationImageId,
      })
        .from(tryoutQuestions)
        .innerJoin(tryoutTopics, eq(tryoutQuestions.topicId, tryoutTopics.id))
        .where(eq(tryoutQuestions.id, question.id))
        .limit(1)

      if (existingQuestion && otherUsage.has(question.id)) {
        if (existingQuestion.topicSlug !== question.topicSlug) {
          throw new TryoutAdminError('TOPIC_NOT_ALLOWED', 'Soal bersama harus disalin sebelum dipindahkan ke section lain.')
        }
        const existingOptions = await tx.select().from(tryoutQuestionOptions)
          .where(eq(tryoutQuestionOptions.questionId, question.id))
          .orderBy(asc(tryoutQuestionOptions.position))
        question.topicSlug = existingQuestion.topicSlug
        question.subtopicSlug = existingQuestion.subtopicSlug
        question.questionType = existingQuestion.questionType as typeof question.questionType
        question.prompt = existingQuestion.prompt
        question.questionImageId = existingQuestion.questionImageId
        question.explanation = existingQuestion.explanation
        question.explanationImageId = existingQuestion.explanationImageId
        question.options = existingOptions.map((option) => ({
          id: option.id,
          label: option.label,
          isCorrect: option.isCorrect,
          scoreValue: option.scoreValue,
        }))
      }

      const topic = await resolveTopic(tx, categoryId, question.topicSlug)

      if (!existingQuestion) {
        await tx.insert(tryoutQuestions).values({
          id: question.id,
          topicId: topic.id,
          subtopicSlug: question.subtopicSlug ?? null,
          questionType: question.questionType,
          prompt: question.prompt,
          questionImageId: question.questionImageId ?? null,
          explanation: question.explanation,
          explanationImageId: question.explanationImageId ?? null,
          authorId,
        })
      } else if (!otherUsage.has(question.id)) {
        await tx.update(tryoutQuestions).set({
          topicId: topic.id,
          subtopicSlug: question.subtopicSlug ?? null,
          questionType: question.questionType,
          prompt: question.prompt,
          questionImageId: question.questionImageId ?? null,
          explanation: question.explanation,
          explanationImageId: question.explanationImageId ?? null,
          updatedAt: new Date(),
        }).where(eq(tryoutQuestions.id, question.id))
        await tx.delete(tryoutQuestionOptions).where(eq(tryoutQuestionOptions.questionId, question.id))
      }

      if (!existingQuestion || !otherUsage.has(question.id)) {
        await tx.insert(tryoutQuestionOptions).values(question.options.map((option, position) => ({
          id: option.id,
          questionId: question.id,
          label: option.label,
          position,
          isCorrect: question.questionType === 'single_correct' ? option.isCorrect : false,
          scoreValue: question.questionType === 'single_correct' ? null : (option.scoreValue ?? 0),
        })))
      }

      await tx.insert(tryoutExamQuestions).values({
        examId,
        sectionId: section.id,
        questionId: question.id,
        position: questionPosition,
        weight: 1,
      })
    }
  }
}

function prepareExamSaveInput(rawInput: TryoutExamInput): TryoutExamInput {
  let normalized = rawInput.category === 'Persiapan CPNS' ? normalizeSkdExamInput(rawInput) : rawInput
  if (normalized.mode === 'practice') {
    normalized = { ...normalized, simulationOpensAt: null, simulationClosesAt: null }
  }
  return normalized
}

export async function createTryoutExam(rawInput: TryoutExamInput, authorId?: string | null, client?: AdminDbClient) {
  const database = await resolveDb(client)
  const input = prepareExamSaveInput(rawInput)
  return database.transaction(async (tx) => {
    const category = await resolveCategory(tx, input.category)
    const now = new Date()
    const durationMinutes = input.category === 'Persiapan CPNS'
      ? input.durationMinutes
      : getTryoutTotalDuration(input.content)
    const passingScore = input.scoringConfig?.profile === 'skd_cpns' ? 0 : input.passingScore

    if (input.status === 'published' && input.scoringConfig?.profile === 'skd_cpns') {
      const issues = validateSkdPublish(input, input.scoringConfig)
      if (issues.length > 0) {
        throw new TryoutAdminError('SKD_VALIDATION', issues[0]!.message)
      }
    }

    const [exam] = await tx.insert(tryoutExams).values({
      title: input.title,
      slug: input.slug,
      description: input.description,
      category: input.category,
      categoryId: category.id,
      accessType: input.accessType,
      creditPrice: input.creditPrice,
      discountCreditPrice: input.discountCreditPrice,
      discountStartsAt: input.discountStartsAt ? new Date(input.discountStartsAt) : null,
      discountEndsAt: input.discountEndsAt ? new Date(input.discountEndsAt) : null,
      mode: input.mode,
      simulationOpensAt: input.simulationOpensAt ? new Date(input.simulationOpensAt) : null,
      simulationClosesAt: input.simulationClosesAt ? new Date(input.simulationClosesAt) : null,
      instructions: input.instructions,
      durationMinutes,
      passingScore,
      scoringConfig: input.scoringConfig,
      attemptLimit: input.attemptLimit,
      shuffleQuestions: input.shuffleQuestions,
      content: input.content,
      status: input.status,
      authorId: authorId ?? null,
      publishedAt: input.status === 'published' ? now : null,
    }).returning()
    await syncExamStructure(tx, exam.id, category.id, input, authorId ?? null)
    const [saved] = await tx.update(tryoutExams).set({ content: input.content }).where(eq(tryoutExams.id, exam.id)).returning()
    return saved
  })
}

export async function updateTryoutExam(examId: string, rawInput: TryoutExamInput, client?: AdminDbClient) {
  const database = await resolveDb(client)
  const input = prepareExamSaveInput(rawInput)
  return database.transaction(async (tx) => {
    const [existing] = await tx.select().from(tryoutExams).where(eq(tryoutExams.id, examId)).limit(1)
    if (!existing) throw new TryoutAdminError('EXAM_NOT_FOUND', 'Tryout tidak ditemukan.')

    if (existing.mode === 'practice' && input.mode === 'simulation') {
      const [{ value: attemptCount }] = await tx.select({ value: count() })
        .from(tryoutAttempts)
        .where(eq(tryoutAttempts.examId, examId))
      if (Number(attemptCount) > 0) {
        throw new TryoutAdminError(
          'SIMULATION_LOCKED',
          'Modul ini sudah pernah dikerjakan. Buat modul baru untuk simulasi.',
        )
      }
    }

    const [{ value: rankedCount }] = await tx.select({ value: count() })
      .from(tryoutAttempts)
      .where(and(eq(tryoutAttempts.examId, examId), eq(tryoutAttempts.isRanked, true)))

    if (Number(rankedCount) > 0) {
      if (input.mode !== existing.mode) {
        throw new TryoutAdminError('SIMULATION_LOCKED', 'Mode tryout tidak dapat diubah setelah ada peserta simulasi.')
      }
      if (existing.mode === 'simulation') {
        const existingOpensMs = existing.simulationOpensAt?.getTime() ?? null
        const nextOpensMs = input.simulationOpensAt ? new Date(input.simulationOpensAt).getTime() : null
        if (existingOpensMs !== nextOpensMs) {
          throw new TryoutAdminError('SIMULATION_LOCKED', 'Waktu buka simulasi tidak dapat diubah setelah ada peserta.')
        }
        const existingClosesMs = existing.simulationClosesAt?.getTime() ?? null
        const nextClosesMs = input.simulationClosesAt ? new Date(input.simulationClosesAt).getTime() : null
        if (existingClosesMs === null || nextClosesMs === null || nextClosesMs < existingClosesMs) {
          throw new TryoutAdminError('SIMULATION_LOCKED', 'Waktu tutup simulasi hanya boleh diperpanjang setelah ada peserta.')
        }
      }
    }

    const category = await resolveCategory(tx, input.category)
    const durationMinutes = input.category === 'Persiapan CPNS'
      ? input.durationMinutes
      : getTryoutTotalDuration(input.content)
    const passingScore = input.scoringConfig?.profile === 'skd_cpns' ? 0 : input.passingScore

    if (input.status === 'published' && input.scoringConfig?.profile === 'skd_cpns') {
      const issues = validateSkdPublish(input, input.scoringConfig)
      if (issues.length > 0) {
        throw new TryoutAdminError('SKD_VALIDATION', issues[0]!.message)
      }
    }

    const [exam] = await tx.update(tryoutExams).set({
      title: input.title,
      slug: input.slug,
      description: input.description,
      category: input.category,
      categoryId: category.id,
      accessType: input.accessType,
      creditPrice: input.creditPrice,
      discountCreditPrice: input.discountCreditPrice,
      discountStartsAt: input.discountStartsAt ? new Date(input.discountStartsAt) : null,
      discountEndsAt: input.discountEndsAt ? new Date(input.discountEndsAt) : null,
      mode: input.mode,
      simulationOpensAt: input.simulationOpensAt ? new Date(input.simulationOpensAt) : null,
      simulationClosesAt: input.simulationClosesAt ? new Date(input.simulationClosesAt) : null,
      instructions: input.instructions,
      durationMinutes,
      passingScore,
      scoringConfig: input.scoringConfig,
      attemptLimit: input.attemptLimit,
      shuffleQuestions: input.shuffleQuestions,
      content: input.content,
      status: input.status,
      publishedAt: input.status === 'published' ? (existing.publishedAt ?? new Date()) : null,
      updatedAt: new Date(),
    }).where(eq(tryoutExams.id, examId)).returning()
    await syncExamStructure(tx, exam.id, category.id, input, existing.authorId)
    const [saved] = await tx.update(tryoutExams).set({ content: input.content }).where(eq(tryoutExams.id, exam.id)).returning()
    return saved
  })
}

export async function saveTryoutQuestion(examId: string, input: TryoutQuestionSaveInput, client?: AdminDbClient) {
  const database = await resolveDb(client)
  return database.transaction(async (tx) => {
    const [exam] = await tx.select().from(tryoutExams).where(eq(tryoutExams.id, examId)).limit(1).for('update')
    if (!exam) throw new TryoutAdminError('EXAM_NOT_FOUND', 'Modul tryout tidak ditemukan.')

    const [otherLink] = await tx.select({ questionId: tryoutExamQuestions.questionId })
      .from(tryoutExamQuestions)
      .where(and(eq(tryoutExamQuestions.questionId, input.question.id), ne(tryoutExamQuestions.examId, examId)))
      .limit(1)
    if (otherLink) {
      const [canonical] = await tx.select({
        topicSlug: tryoutTopics.slug,
        subtopicSlug: tryoutQuestions.subtopicSlug,
        questionType: tryoutQuestions.questionType,
        prompt: tryoutQuestions.prompt,
        questionImageId: tryoutQuestions.questionImageId,
        explanation: tryoutQuestions.explanation,
        explanationImageId: tryoutQuestions.explanationImageId,
      }).from(tryoutQuestions).innerJoin(tryoutTopics, eq(tryoutQuestions.topicId, tryoutTopics.id))
        .where(eq(tryoutQuestions.id, input.question.id)).limit(1)
      const options = await tx.select().from(tryoutQuestionOptions)
        .where(eq(tryoutQuestionOptions.questionId, input.question.id)).orderBy(asc(tryoutQuestionOptions.position))
      const question = input.question
      const unchanged = canonical && canonical.topicSlug === question.topicSlug
        && (canonical.subtopicSlug ?? null) === (question.subtopicSlug ?? null)
        && canonical.questionType === question.questionType
        && canonical.prompt === question.prompt
        && canonical.questionImageId === (question.questionImageId ?? null)
        && canonical.explanation === question.explanation
        && canonical.explanationImageId === (question.explanationImageId ?? null)
        && options.length === question.options.length
        && options.every((option, index) => option.id === question.options[index]?.id
          && option.label === question.options[index]?.label
          && option.isCorrect === (question.questionType === 'single_correct' ? question.options[index]?.isCorrect : false)
          && option.scoreValue === (question.questionType === 'single_correct' ? null : (question.options[index]?.scoreValue ?? 0)))
      if (!unchanged) throw new TryoutAdminError('QUESTION_SHARED', 'Soal ini digunakan modul lain. Klik “Jadikan salinan untuk diedit” sebelum menyimpan perubahan.')
    }

    const stored = parseStoredTryoutExam({
      ...exam,
      discountStartsAt: exam.discountStartsAt?.toISOString() ?? null,
      discountEndsAt: exam.discountEndsAt?.toISOString() ?? null,
      simulationOpensAt: exam.simulationOpensAt?.toISOString() ?? null,
      simulationClosesAt: exam.simulationClosesAt?.toISOString() ?? null,
    })
    if (!stored.success) throw new TryoutAdminError('INVALID_QUESTION_SAVE', 'Data modul lama perlu diperiksa sebelum soal dapat disimpan.')
    const content = mergeSavedTryoutQuestion(stored.data.content, input)
    const parsed = TryoutExamInputSchema.safeParse({
      ...stored.data,
      durationMinutes: getTryoutTotalDuration(content),
      content,
    })
    if (!parsed.success) throw new TryoutAdminError('INVALID_QUESTION_SAVE', parsed.error.issues[0]?.message ?? 'Soal tidak valid.')
    const normalizedData = prepareExamSaveInput(parsed.data)
    const question = normalizedData.content.flatMap((section) => section.questions)
      .find((item) => item.id === input.question.id)!
    const topic = await resolveTopic(tx, exam.categoryId, question.topicSlug)
    if (!otherLink) {
      const [existingQuestion] = await tx.select({ id: tryoutQuestions.id })
        .from(tryoutQuestions).where(eq(tryoutQuestions.id, question.id)).limit(1)
      const questionValues = {
        topicId: topic.id,
        subtopicSlug: question.subtopicSlug ?? null,
        questionType: question.questionType,
        prompt: question.prompt,
        questionImageId: question.questionImageId ?? null,
        explanation: question.explanation,
        explanationImageId: question.explanationImageId ?? null,
      }
      if (existingQuestion) {
        await tx.update(tryoutQuestions).set({ ...questionValues, updatedAt: new Date() })
          .where(eq(tryoutQuestions.id, question.id))
        await tx.delete(tryoutQuestionOptions).where(eq(tryoutQuestionOptions.questionId, question.id))
      } else {
        await tx.insert(tryoutQuestions).values({ id: question.id, ...questionValues, authorId: exam.authorId })
      }
      await tx.insert(tryoutQuestionOptions).values(question.options.map((option, position) => ({
        id: option.id,
        questionId: question.id,
        label: option.label,
        position,
        isCorrect: question.questionType === 'single_correct' ? option.isCorrect : false,
        scoreValue: question.questionType === 'single_correct' ? null : (option.scoreValue ?? 0),
      })))
    }
    await tx.delete(tryoutExamQuestions).where(eq(tryoutExamQuestions.examId, examId))
    await tx.delete(tryoutExamSections).where(eq(tryoutExamSections.examId, examId))
    await tx.insert(tryoutExamSections).values(normalizedData.content.map((section, position) => ({
      id: section.id,
      examId,
      title: section.title,
      description: section.description,
      durationMinutes: section.durationMinutes,
      breakDurationMinutes: section.breakDurationMinutes,
      position,
    })))
    await tx.insert(tryoutExamQuestions).values(normalizedData.content.flatMap((section) => section.questions.map((item, position) => ({
      examId,
      sectionId: section.id,
      questionId: item.id,
      position,
      weight: 1,
    }))))
    const [saved] = await tx.update(tryoutExams).set({
      content: normalizedData.content,
      durationMinutes: normalizedData.durationMinutes,
      passingScore: normalizedData.passingScore,
      scoringConfig: normalizedData.scoringConfig,
      updatedAt: new Date(),
    }).where(eq(tryoutExams.id, examId)).returning()
    return saved
  })
}

export async function listTryoutQuestionBank(client?: AdminDbClient): Promise<AdminQuestionBankItem[]> {
  const database = await resolveDb(client)
  const [questions, options, links] = await Promise.all([
    database.select({
      id: tryoutQuestions.id,
      topicSlug: tryoutTopics.slug,
      topicName: tryoutTopics.name,
      subtopicSlug: tryoutQuestions.subtopicSlug,
      questionType: tryoutQuestions.questionType,
      prompt: tryoutQuestions.prompt,
      questionImageId: tryoutQuestions.questionImageId,
      explanation: tryoutQuestions.explanation,
      explanationImageId: tryoutQuestions.explanationImageId,
    }).from(tryoutQuestions)
      .innerJoin(tryoutTopics, eq(tryoutQuestions.topicId, tryoutTopics.id))
      .where(eq(tryoutQuestions.status, 'active'))
      .orderBy(asc(tryoutTopics.name), asc(tryoutQuestions.createdAt)),
    database.select().from(tryoutQuestionOptions)
      .orderBy(asc(tryoutQuestionOptions.questionId), asc(tryoutQuestionOptions.position)),
    database.select({ examId: tryoutExamQuestions.examId, questionId: tryoutExamQuestions.questionId })
      .from(tryoutExamQuestions),
  ])

  return questions.flatMap((question) => {
    const questionType = question.questionType as AdminQuestionBankItem['questionType']
    if (!['single_correct', 'weighted_choice'].includes(questionType)) return []
    return [{
      id: question.id,
      topicSlug: question.topicSlug,
      topicName: question.topicName,
      subtopicSlug: question.subtopicSlug,
      questionType,
      prompt: question.prompt,
      questionImageId: question.questionImageId,
      explanation: question.explanation,
      explanationImageId: question.explanationImageId,
      options: options.filter((option) => option.questionId === question.id).map((option) => ({
        id: option.id,
        label: option.label,
        isCorrect: option.isCorrect,
        scoreValue: option.scoreValue,
      })),
      linkedExamIds: links.filter((link) => link.questionId === question.id).map((link) => link.examId),
    }]
  })
}
