import { and, count, desc, eq } from 'drizzle-orm'

import type { db as dbType } from '@/db'
import { tryoutAttempts, tryoutExams, tryoutModuleAccess } from '@/db/schema/tryouts'
import { safeRecordActivity } from '@/features/todos/services/todo.service'
import { parseStoredTryoutExam } from './schema'
import { scoreTryoutContent } from './scoring'
import {
  formatWibDateTime,
  getSimulationPhase,
  isAttemptReviewLocked,
  type SimulationPhase,
} from './simulation'
import {
  buildAttemptSections,
  classifyTransitionPosition,
  isSectionlessContent,
  mergeSectionAnswers,
  normalizeAttemptClock,
  validAnswers,
  type PublicAttemptSection,
} from './attempt-state'

export type AttemptDbClient = typeof dbType

export type AttemptServiceOptions = {
  now?: Date
  client?: AttemptDbClient
}

async function resolveDb(client?: AttemptDbClient): Promise<AttemptDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const record = error as { code?: unknown; cause?: unknown }
  if (record.code === '23505') return true
  if (record.cause && typeof record.cause === 'object' && (record.cause as { code?: unknown }).code === '23505') {
    return true
  }
  return false
}

export type TryoutAttemptErrorCode =
  | 'EXAM_NOT_FOUND'
  | 'ACCESS_REQUIRED'
  | 'ATTEMPT_LIMIT'
  | 'ATTEMPT_NOT_FOUND'
  | 'INVALID_PHASE'
  | 'SIMULATION_NOT_OPEN'
  | 'SIMULATION_ALREADY_TAKEN'

export class TryoutAttemptError extends Error {
  constructor(public readonly code: TryoutAttemptErrorCode, message: string) {
    super(message)
    this.name = 'TryoutAttemptError'
  }
}

type StoredExam = typeof tryoutExams.$inferSelect
type StoredAttempt = typeof tryoutAttempts.$inferSelect
type TryoutResult = ReturnType<typeof scoreTryoutContent>
type AttemptTransaction = Parameters<Parameters<AttemptDbClient['transaction']>[0]>[0]

export type PublicTryoutAttemptState = {
  attemptId: string
  attemptNumber: number
  attemptLimit: number | null
  remainingAttempts: number | null
  status: 'in_progress' | 'completed'
  phase: 'section' | 'break' | 'completed'
  sectionIndex: number
  questionIndex: number
  answers: Record<string, string>
  secondsRemaining: number
  result: TryoutResult | null
  sections: PublicAttemptSection[]
  sectionless: boolean
  isRanked: boolean
  reviewLocked: boolean
  reviewOpensAt: string | null
  simulationPhase: SimulationPhase
}

function parseExam(exam: StoredExam) {
  const parsed = parseStoredTryoutExam({
    title: exam.title,
    slug: exam.slug,
    description: exam.description,
    category: exam.category,
    instructions: exam.instructions,
    accessType: exam.accessType,
    creditPrice: exam.creditPrice,
    discountCreditPrice: exam.discountCreditPrice,
    discountStartsAt: exam.discountStartsAt?.toISOString() ?? null,
    discountEndsAt: exam.discountEndsAt?.toISOString() ?? null,
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt?.toISOString() ?? null,
    simulationClosesAt: exam.simulationClosesAt?.toISOString() ?? null,
    durationMinutes: exam.durationMinutes,
    passingScore: exam.passingScore,
    scoringConfig: exam.scoringConfig,
    attemptLimit: exam.attemptLimit,
    shuffleQuestions: exam.shuffleQuestions,
    status: exam.status,
    content: exam.content,
  })
  if (!parsed.success) throw new TryoutAttemptError('EXAM_NOT_FOUND', 'Isi tryout tidak valid.')
  return parsed.data
}

function secondsUntil(value: Date, now = new Date()) {
  return Math.max(0, Math.ceil((value.getTime() - now.getTime()) / 1_000))
}

function publicState(
  exam: Pick<StoredExam, 'mode' | 'simulationOpensAt' | 'simulationClosesAt'>,
  attempt: StoredAttempt,
  attemptLimit: number | null,
  usedAttempts: number,
  now = new Date(),
): PublicTryoutAttemptState {
  const simulationSchedule = {
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt,
    simulationClosesAt: exam.simulationClosesAt,
  }
  const simulationPhase = getSimulationPhase(simulationSchedule, now)
  const reviewLocked = attempt.status === 'completed' && isAttemptReviewLocked(simulationSchedule, attempt, now)
  const rawResult = attempt.result as TryoutResult | null
  const result = rawResult && reviewLocked
    ? { ...rawResult, reviews: [] }
    : rawResult

  return {
    attemptId: attempt.id,
    attemptNumber: attempt.attemptNumber,
    attemptLimit,
    remainingAttempts: attemptLimit === null ? null : Math.max(0, attemptLimit - usedAttempts),
    status: attempt.status as 'in_progress' | 'completed',
    phase: attempt.phase as 'section' | 'break' | 'completed',
    sectionIndex: attempt.currentSectionIndex,
    questionIndex: attempt.currentQuestionIndex,
    answers: attempt.answers,
    secondsRemaining: attempt.status === 'in_progress' ? secondsUntil(attempt.phaseEndsAt, now) : 0,
    result,
    sections: buildAttemptSections(attempt.contentSnapshot),
    sectionless: isSectionlessContent(attempt.contentSnapshot),
    isRanked: attempt.isRanked,
    reviewLocked,
    reviewOpensAt: reviewLocked ? (exam.simulationClosesAt?.toISOString() ?? null) : null,
    simulationPhase,
  }
}

function completeValues(attempt: StoredAttempt, answers: Record<string, string>, completedAt: Date) {
  const normalizedAnswers = validAnswers(attempt.contentSnapshot, answers)
  const result = scoreTryoutContent(attempt.contentSnapshot, attempt.passingScore, normalizedAnswers, attempt.scoringConfig)
  return {
    status: 'completed',
    phase: 'completed',
    answers: normalizedAnswers,
    result: result as unknown as Record<string, unknown>,
    phaseEndsAt: completedAt,
    completedAt,
    updatedAt: completedAt,
    currentQuestionIndex: attempt.currentQuestionIndex,
  } as const
}

async function loadContext(tx: AttemptTransaction, userId: string, slug: string) {
  const [exam] = await tx.select().from(tryoutExams)
    .where(and(eq(tryoutExams.slug, slug), eq(tryoutExams.status, 'published'))).limit(1)
  if (!exam) throw new TryoutAttemptError('EXAM_NOT_FOUND', 'Tryout tidak ditemukan.')
  const [access] = await tx.select().from(tryoutModuleAccess)
    .where(and(eq(tryoutModuleAccess.userId, userId), eq(tryoutModuleAccess.examId, exam.id))).for('update').limit(1)
  if (!access) throw new TryoutAttemptError('ACCESS_REQUIRED', 'Buka modul ini terlebih dahulu untuk mengerjakan tryout.')
  return { exam, access }
}

async function loadAutosaveContext(tx: AttemptTransaction, userId: string, slug: string) {
  const [exam] = await tx.select({
    id: tryoutExams.id,
    status: tryoutExams.status,
    mode: tryoutExams.mode,
    simulationOpensAt: tryoutExams.simulationOpensAt,
    simulationClosesAt: tryoutExams.simulationClosesAt,
  }).from(tryoutExams)
    .where(and(eq(tryoutExams.slug, slug), eq(tryoutExams.status, 'published'))).limit(1)
  if (!exam) throw new TryoutAttemptError('EXAM_NOT_FOUND', 'Tryout tidak ditemukan.')
  const [access] = await tx.select().from(tryoutModuleAccess)
    .where(and(eq(tryoutModuleAccess.userId, userId), eq(tryoutModuleAccess.examId, exam.id))).for('update').limit(1)
  if (!access) throw new TryoutAttemptError('ACCESS_REQUIRED', 'Buka modul ini terlebih dahulu untuk mengerjakan tryout.')
  return { exam, access }
}

async function normalizeExpiredAttempt(
  tx: AttemptTransaction,
  attempt: StoredAttempt,
  now = new Date(),
): Promise<{ attempt: StoredAttempt; newlyCompletedAt: Date | null }> {
  if (attempt.status !== 'in_progress') return { attempt, newlyCompletedAt: null }
  const normalized = normalizeAttemptClock({
    status: attempt.status as 'in_progress' | 'completed',
    phase: attempt.phase as 'section' | 'break' | 'completed',
    sectionIndex: attempt.currentSectionIndex,
    questionIndex: attempt.currentQuestionIndex,
    phaseEndsAt: attempt.phaseEndsAt,
    content: attempt.contentSnapshot,
    answers: attempt.answers,
  }, now)

  if (normalized.status === 'completed') {
    const expiredCompletedAt = attempt.phaseEndsAt <= now ? attempt.phaseEndsAt : now
    const [completed] = await tx.update(tryoutAttempts)
      .set(completeValues(attempt, attempt.answers, expiredCompletedAt))
      .where(eq(tryoutAttempts.id, attempt.id)).returning()
    return { attempt: completed, newlyCompletedAt: expiredCompletedAt }
  }
  if (!normalized.changed) return { attempt, newlyCompletedAt: null }
  const [updated] = await tx.update(tryoutAttempts).set({
    phase: normalized.phase,
    currentSectionIndex: normalized.sectionIndex,
    currentQuestionIndex: normalized.questionIndex,
    phaseEndsAt: normalized.phaseEndsAt,
    updatedAt: now,
  }).where(eq(tryoutAttempts.id, attempt.id)).returning()
  return { attempt: updated, newlyCompletedAt: null }
}

export async function startOrResumeTryoutAttempt(userId: string, slug: string, options?: AttemptServiceOptions) {
  const activeDb = await resolveDb(options?.client)
  const now = options?.now ?? new Date()
  let outcome: { state: PublicTryoutAttemptState; activityAt: Date | null }

  try {
    outcome = await activeDb.transaction(async (tx) => {
      const { exam, access } = await loadContext(tx, userId, slug)
      const parsed = parseExam(exam)
      const simulationPhase = getSimulationPhase({
        mode: exam.mode,
        simulationOpensAt: exam.simulationOpensAt,
        simulationClosesAt: exam.simulationClosesAt,
      }, now)

      if (simulationPhase === 'upcoming') {
        throw new TryoutAttemptError('SIMULATION_NOT_OPEN', `Simulasi dibuka pada ${formatWibDateTime(exam.simulationOpensAt!)}.`)
      }

      const [{ value: usedAttempts }] = await tx.select({ value: count() }).from(tryoutAttempts)
        .where(eq(tryoutAttempts.accessId, access.id))

      if (simulationPhase === 'open') {
        const [rankedAttempt] = await tx.select().from(tryoutAttempts)
          .where(and(
            eq(tryoutAttempts.examId, exam.id),
            eq(tryoutAttempts.userId, userId),
            eq(tryoutAttempts.isRanked, true),
          ))
          .limit(1)

        if (rankedAttempt) {
          if (rankedAttempt.status === 'completed') {
            throw new TryoutAttemptError('SIMULATION_ALREADY_TAKEN', 'Kamu sudah mengikuti simulasi ini.')
          }
          const normalized = await normalizeExpiredAttempt(tx, rankedAttempt, now)
          return {
            state: publicState(exam, normalized.attempt, access.attemptLimit, Number(usedAttempts), now),
            activityAt: normalized.newlyCompletedAt,
          }
        }

        if (access.accessExpiresAt && access.accessExpiresAt <= now) {
          throw new TryoutAttemptError('ACCESS_REQUIRED', 'Akses Langkah Go untuk modul ini sudah berakhir. Beli modul dengan Kredit atau aktifkan kembali Langkah Go.')
        }

        const firstDuration = parsed.content[0]!.durationMinutes
        const [created] = await tx.insert(tryoutAttempts).values({
          accessId: access.id,
          userId,
          examId: exam.id,
          attemptNumber: Number(usedAttempts) + 1,
          isRanked: true,
          contentSnapshot: parsed.content,
          scoringConfig: exam.scoringConfig,
          passingScore: exam.passingScore,
          phaseEndsAt: new Date(now.getTime() + firstDuration * 60_000),
          startedAt: now,
          updatedAt: now,
        }).returning()
        return {
          state: publicState(exam, created, access.attemptLimit, Number(usedAttempts) + 1, now),
          activityAt: null as Date | null,
        }
      }

      const [active] = await tx.select().from(tryoutAttempts)
        .where(and(eq(tryoutAttempts.accessId, access.id), eq(tryoutAttempts.status, 'in_progress')))
        .orderBy(desc(tryoutAttempts.attemptNumber)).limit(1)
      if (active) {
        const normalized = await normalizeExpiredAttempt(tx, active, now)
        return {
          state: publicState(exam, normalized.attempt, access.attemptLimit, Number(usedAttempts), now),
          activityAt: normalized.newlyCompletedAt,
        }
      }
      if (access.accessExpiresAt && access.accessExpiresAt <= now) {
        throw new TryoutAttemptError('ACCESS_REQUIRED', 'Akses Langkah Go untuk modul ini sudah berakhir. Beli modul dengan Kredit atau aktifkan kembali Langkah Go.')
      }
      if (access.attemptLimit !== null && Number(usedAttempts) >= access.attemptLimit) {
        throw new TryoutAttemptError('ATTEMPT_LIMIT', `Batas ${access.attemptLimit} kali pengerjaan untuk modul ini sudah digunakan.`)
      }
      const firstDuration = parsed.content[0]!.durationMinutes
      const [created] = await tx.insert(tryoutAttempts).values({
        accessId: access.id,
        userId,
        examId: exam.id,
        attemptNumber: Number(usedAttempts) + 1,
        isRanked: false,
        contentSnapshot: parsed.content,
        scoringConfig: exam.scoringConfig,
        passingScore: exam.passingScore,
        phaseEndsAt: new Date(now.getTime() + firstDuration * 60_000),
        startedAt: now,
        updatedAt: now,
      }).returning()
      return {
        state: publicState(exam, created, access.attemptLimit, Number(usedAttempts) + 1, now),
        activityAt: null as Date | null,
      }
    })
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new TryoutAttemptError('SIMULATION_ALREADY_TAKEN', 'Kamu sudah mengikuti simulasi ini.')
    }
    throw error
  }

  if (outcome.activityAt) {
    await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb)
  }
  return outcome.state
}

export type TryoutAutosaveResult =
  | { status: 'in_progress'; savedAt: string }
  | { status: 'completed'; attempt: PublicTryoutAttemptState }

export async function saveTryoutAttemptProgress(
  userId: string,
  slug: string,
  input: { attemptId: string; answers: Record<string, string>; currentQuestionIndex: number },
  options?: AttemptServiceOptions,
): Promise<TryoutAutosaveResult> {
  const activeDb = await resolveDb(options?.client)
  const now = options?.now ?? new Date()
  const outcome = await activeDb.transaction(async (tx) => {
    const { exam, access } = await loadAutosaveContext(tx, userId, slug)
    const [stored] = await tx.select().from(tryoutAttempts)
      .where(and(eq(tryoutAttempts.id, input.attemptId), eq(tryoutAttempts.accessId, access.id), eq(tryoutAttempts.userId, userId))).limit(1)
    if (!stored) throw new TryoutAttemptError('ATTEMPT_NOT_FOUND', 'Sesi pengerjaan tidak ditemukan.')
    const normalized = await normalizeExpiredAttempt(tx, stored, now)
    const attempt = normalized.attempt
    if (attempt.status !== 'in_progress') {
      return {
        result: {
          status: 'completed' as const,
          attempt: publicState(exam, attempt, access.attemptLimit, attempt.attemptNumber, now),
        },
        activityAt: normalized.newlyCompletedAt,
      }
    }
    const section = attempt.contentSnapshot[attempt.currentSectionIndex]
    const questionIndex = Math.min(input.currentQuestionIndex, Math.max(0, (section?.questions.length ?? 1) - 1))
    await tx.update(tryoutAttempts).set({
      answers: mergeSectionAnswers(attempt.answers, validAnswers(attempt.contentSnapshot, input.answers), section),
      currentQuestionIndex: questionIndex,
      updatedAt: now,
    }).where(eq(tryoutAttempts.id, attempt.id)).returning({ id: tryoutAttempts.id, status: tryoutAttempts.status })
    return {
      result: {
        status: 'in_progress' as const,
        savedAt: now.toISOString(),
      },
      activityAt: normalized.newlyCompletedAt,
    }
  })

  if (outcome.activityAt) {
    await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb)
  }
  return outcome.result
}

export async function transitionTryoutAttempt(
  userId: string,
  slug: string,
  input: {
    attemptId: string
    answers: Record<string, string>
    currentQuestionIndex: number
    action: 'finish_section' | 'skip_break'
    phase?: 'section' | 'break'
    sectionIndex?: number
  },
  options?: AttemptServiceOptions,
) {
  const activeDb = await resolveDb(options?.client)
  const now = options?.now ?? new Date()
  const outcome = await activeDb.transaction(async (tx) => {
    const { exam, access } = await loadContext(tx, userId, slug)
    const [stored] = await tx.select().from(tryoutAttempts)
      .where(and(eq(tryoutAttempts.id, input.attemptId), eq(tryoutAttempts.accessId, access.id), eq(tryoutAttempts.userId, userId))).limit(1)
    if (!stored) throw new TryoutAttemptError('ATTEMPT_NOT_FOUND', 'Sesi pengerjaan tidak ditemukan.')
    const normalized = await normalizeExpiredAttempt(tx, stored, now)
    const attempt = normalized.attempt
    if (attempt.status !== 'in_progress') {
      return {
        state: publicState(exam, attempt, access.attemptLimit, attempt.attemptNumber, now),
        activityAt: normalized.newlyCompletedAt,
      }
    }

    // Klien lama mungkin tidak mengirim phase/sectionIndex. Tanpa field tersebut,
    // perlakukan seperti perilaku sebelumnya (tanpa deteksi stale).
    if (input.phase !== undefined && input.sectionIndex !== undefined) {
      const relation = classifyTransitionPosition(
        { phase: input.phase, sectionIndex: input.sectionIndex },
        {
          status: attempt.status as 'in_progress' | 'completed',
          phase: attempt.phase as 'section' | 'break' | 'completed',
          sectionIndex: attempt.currentSectionIndex,
        },
      )
      // Timer server sudah memajukan fase. Jangan terapkan transisi telat dan
      // jangan simpan jawaban telat ke section yang sudah berakhir.
      if (relation === 'stale') {
        return {
          state: publicState(exam, attempt, access.attemptLimit, attempt.attemptNumber, now),
          activityAt: null as Date | null,
        }
      }
      if (relation === 'invalid') throw new TryoutAttemptError('INVALID_PHASE', 'Posisi section tidak sesuai dengan sesi yang sedang berjalan.')
    }

    const answers = validAnswers(attempt.contentSnapshot, input.answers)

    if (input.action === 'skip_break') {
      if (attempt.phase !== 'break') throw new TryoutAttemptError('INVALID_PHASE', 'Sesi tidak sedang berada pada jeda.')
      const nextIndex = attempt.currentSectionIndex + 1
      const [updated] = await tx.update(tryoutAttempts).set({
        // Jeda tidak punya section aktif; jawaban telat tidak boleh diterapkan.
        answers: attempt.answers,
        phase: 'section',
        currentSectionIndex: nextIndex,
        currentQuestionIndex: 0,
        phaseEndsAt: new Date(now.getTime() + (attempt.contentSnapshot[nextIndex]!.durationMinutes ?? 30) * 60_000),
        updatedAt: now,
      }).where(eq(tryoutAttempts.id, attempt.id)).returning()
      return {
        state: publicState(exam, updated, access.attemptLimit, attempt.attemptNumber, now),
        activityAt: null as Date | null,
      }
    }

    if (attempt.phase !== 'section') throw new TryoutAttemptError('INVALID_PHASE', 'Section ini sudah berakhir.')
    const section = attempt.contentSnapshot[attempt.currentSectionIndex]!
    const sectionAnswers = mergeSectionAnswers(attempt.answers, answers, section)
    if (attempt.currentSectionIndex >= attempt.contentSnapshot.length - 1) {
      const [completed] = await tx.update(tryoutAttempts).set(completeValues(attempt, sectionAnswers, now))
        .where(eq(tryoutAttempts.id, attempt.id)).returning()
      return {
        examId: exam.id,
        state: publicState(exam, completed, access.attemptLimit, attempt.attemptNumber, now),
        activityAt: now,
      }
    }
    if ((section.breakDurationMinutes ?? 0) > 0) {
      const [updated] = await tx.update(tryoutAttempts).set({ answers: sectionAnswers, phase: 'break', phaseEndsAt: new Date(now.getTime() + (section.breakDurationMinutes ?? 0) * 60_000), updatedAt: now })
        .where(eq(tryoutAttempts.id, attempt.id)).returning()
      return {
        examId: exam.id,
        state: publicState(exam, updated, access.attemptLimit, attempt.attemptNumber, now),
        activityAt: null as Date | null,
      }
    }
    const nextIndex = attempt.currentSectionIndex + 1
    const [updated] = await tx.update(tryoutAttempts).set({
      answers: sectionAnswers,
      currentSectionIndex: nextIndex,
      currentQuestionIndex: 0,
      phaseEndsAt: new Date(now.getTime() + (attempt.contentSnapshot[nextIndex]!.durationMinutes ?? 30) * 60_000),
      updatedAt: now,
    }).where(eq(tryoutAttempts.id, attempt.id)).returning()
    return {
      examId: exam.id,
      state: publicState(exam, updated, access.attemptLimit, attempt.attemptNumber, now),
      activityAt: null as Date | null,
    }
  })

  if (outcome.activityAt) {
    await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb, { sourceId: outcome.examId })
  }
  return outcome.state
}

export async function completeTryoutAttempt(
  userId: string,
  slug: string,
  input: { attemptId: string; answers: Record<string, string> },
  options?: AttemptServiceOptions,
) {
  const activeDb = await resolveDb(options?.client)
  const now = options?.now ?? new Date()
  const outcome = await activeDb.transaction(async (tx) => {
    const { exam, access } = await loadContext(tx, userId, slug)
    const [attempt] = await tx.select().from(tryoutAttempts)
      .where(and(eq(tryoutAttempts.id, input.attemptId), eq(tryoutAttempts.accessId, access.id), eq(tryoutAttempts.userId, userId))).limit(1)
    if (!attempt) throw new TryoutAttemptError('ATTEMPT_NOT_FOUND', 'Sesi pengerjaan tidak ditemukan.')
    if (attempt.status === 'completed') {
      return {
        examId: exam.id,
        state: publicState(exam, attempt, access.attemptLimit, attempt.attemptNumber, now),
        activityAt: null as Date | null,
      }
    }
    const answers = validAnswers(attempt.contentSnapshot, input.answers)
    const [completed] = await tx.update(tryoutAttempts).set(completeValues(attempt, answers, now))
      .where(eq(tryoutAttempts.id, attempt.id)).returning()
    return {
      examId: exam.id,
      state: publicState(exam, completed, access.attemptLimit, attempt.attemptNumber, now),
      activityAt: now,
    }
  })

  if (outcome.activityAt) {
    await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb, { sourceId: outcome.examId })
  }
  return outcome.state
}

export async function listUserTryoutAttempts(userId: string, options?: AttemptServiceOptions) {
  try {
    const activeDb = await resolveDb(options?.client)
    const now = options?.now ?? new Date()
    const rows = await activeDb.select({
      id: tryoutAttempts.id,
      slug: tryoutExams.slug,
      title: tryoutExams.title,
      attemptNumber: tryoutAttempts.attemptNumber,
      isRanked: tryoutAttempts.isRanked,
      mode: tryoutExams.mode,
      simulationOpensAt: tryoutExams.simulationOpensAt,
      simulationClosesAt: tryoutExams.simulationClosesAt,
      status: tryoutAttempts.status,
      result: tryoutAttempts.result,
      startedAt: tryoutAttempts.startedAt,
      completedAt: tryoutAttempts.completedAt,
      updatedAt: tryoutAttempts.updatedAt,
    }).from(tryoutAttempts)
      .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
      .where(eq(tryoutAttempts.userId, userId))
      .orderBy(desc(tryoutAttempts.updatedAt))
      .limit(20)
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      attemptNumber: row.attemptNumber,
      isRanked: row.isRanked,
      reviewLocked: row.status === 'completed' && isAttemptReviewLocked({
        mode: row.mode,
        simulationOpensAt: row.simulationOpensAt,
        simulationClosesAt: row.simulationClosesAt,
      }, { isRanked: row.isRanked }, now),
      status: row.status as 'in_progress' | 'completed',
      score: typeof row.result?.score === 'number' ? row.result.score : null,
      points: typeof row.result?.points === 'number' ? row.result.points : null,
      maxPoints: typeof row.result?.maxPoints === 'number' ? row.result.maxPoints : null,
      startedAt: row.startedAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
    }))
  } catch (error) {
    console.error('[tryout] gagal membaca riwayat percobaan', error)
    return []
  }
}

export async function getUserTryoutAttempt(
  userId: string,
  slug: string,
  attemptId: string,
  options?: AttemptServiceOptions,
) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)) return null
  try {
    const activeDb = await resolveDb(options?.client)
    const now = options?.now ?? new Date()
    const outcome = await activeDb.transaction(async (tx) => {
      const { exam, access } = await loadContext(tx, userId, slug)
      const [stored] = await tx.select().from(tryoutAttempts)
        .where(and(eq(tryoutAttempts.id, attemptId), eq(tryoutAttempts.accessId, access.id), eq(tryoutAttempts.userId, userId))).limit(1)
      if (!stored) return null
      const normalized = await normalizeExpiredAttempt(tx, stored, now)
      const [{ value: usedAttempts }] = await tx.select({ value: count() }).from(tryoutAttempts)
        .where(eq(tryoutAttempts.accessId, access.id))
      return {
        state: publicState(exam, normalized.attempt, access.attemptLimit, Number(usedAttempts), now),
        activityAt: normalized.newlyCompletedAt,
      }
    })
    if (!outcome) return null
    if (outcome.activityAt) {
      await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb)
    }
    return outcome.state
  } catch (error) {
    console.error('[tryout] gagal membaca detail percobaan', error)
    return null
  }
}

export async function getUserSimulationAttempt(
  userId: string,
  slug: string,
  options?: AttemptServiceOptions,
): Promise<PublicTryoutAttemptState | null> {
  try {
    const activeDb = await resolveDb(options?.client)
    const now = options?.now ?? new Date()
    const outcome = await activeDb.transaction(async (tx) => {
      const { exam, access } = await loadContext(tx, userId, slug)
      const phase = getSimulationPhase({
        mode: exam.mode,
        simulationOpensAt: exam.simulationOpensAt,
        simulationClosesAt: exam.simulationClosesAt,
      }, now)
      if (phase !== 'open' && phase !== 'closed') {
        return null
      }
      const [rankedAttempt] = await tx.select().from(tryoutAttempts)
        .where(and(
          eq(tryoutAttempts.examId, exam.id),
          eq(tryoutAttempts.userId, userId),
          eq(tryoutAttempts.isRanked, true),
        ))
        .limit(1)
      if (!rankedAttempt) return null
      if (phase === 'closed' && rankedAttempt.status !== 'in_progress') {
        return null
      }
      const normalized = await normalizeExpiredAttempt(tx, rankedAttempt, now)
      const [{ value: usedAttempts }] = await tx.select({ value: count() }).from(tryoutAttempts)
        .where(eq(tryoutAttempts.accessId, access.id))
      return {
        state: publicState(exam, normalized.attempt, access.attemptLimit, Number(usedAttempts), now),
        activityAt: normalized.newlyCompletedAt,
      }
    })
    if (!outcome) return null
    if (outcome.activityAt) {
      await safeRecordActivity(userId, 'tryout', outcome.activityAt, activeDb)
    }
    return outcome.state
  } catch (error) {
    if (error instanceof TryoutAttemptError) return null
    console.error('[tryout] gagal membaca sesi simulasi', error)
    return null
  }
}
