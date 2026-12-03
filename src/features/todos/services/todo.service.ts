import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm'

import type { db as dbType } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { applicationEvents, jobApplications } from '@/db/schema/job-applications'
import {
  learningCourses,
  learningCourseVersions,
  learningEnrollments,
  learningLessonProgress,
  learningQuizAttempts,
} from '@/db/schema/learning'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { todos, userActivityDays } from '@/db/schema/todos'
import { tryoutAttempts, tryoutExams, tryoutModuleAccess } from '@/db/schema/tryouts'
import { calculateResumeCompletion } from '@/features/resume-builder/lib/defaults'
import { ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import type { ResumeContent } from '@/features/resume-builder/types'
import { analysisHasDraftSource } from '@/features/analysis/lib/cv-storage'
import { resolveChecklistForAnalysisResult } from '@/features/analysis/lib/v5-checklist'
import { isFeatureEnabled } from '@/lib/features'

type LearningContent = {
  modules?: Array<{ lessons?: unknown[]; quiz?: unknown }>
}

function isAttemptReviewLocked(
  exam: { mode?: string | null; simulationOpensAt?: Date | null; simulationClosesAt?: Date | null },
  attempt: { isRanked?: boolean | null },
  now: Date,
): boolean {
  if (!isFeatureEnabled('tryouts')) return true
  if (exam.mode !== 'simulation' || !attempt.isRanked) return false
  if (!exam.simulationClosesAt) return false
  return now < exam.simulationClosesAt
}

function findSubtopic(slug: string): { groupName?: string; name: string } | null {
  if (!slug) return null
  return { name: slug }
}
import { diffWibDays, wibDayKey, wibStartOfDay } from '@/lib/wib-date'
import {
  evaluateExperienceBulletNeedsFix,
  findMissingCoreResumeSections,
  isBulletFixed,
  selectDailyFocusCandidates,
  type MissingResumeSection,
} from '../lib/focus-helpers'
import { calculateWibStreak, type StreakSummary } from '../lib/streak'
import type {
  ActivitySource,
  FeatureTargetAction,
  FocusFeatureCatalog,
  TodoItem,
  TodoKind,
  TodoSource,
  TodoStatus,
} from '../schemas/todo.schema'

export type DbClient = typeof dbType

const DAILY_FOCUS_LIMIT = 3
const DONE_RETENTION_HOURS = 24
const SKIP_DAYS = 3
const AUTO_SYNC_THROTTLE_MS = 10 * 60 * 1000
const MAX_SYNC_CACHE_ENTRIES = 1000
const lastAutoSyncAt = new Map<string, number>()

async function getDb(client?: DbClient): Promise<DbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

function setLastAutoSyncAt(userId: string, nowMs: number) {
  lastAutoSyncAt.delete(userId)

  if (lastAutoSyncAt.size >= MAX_SYNC_CACHE_ENTRIES) {
    const expiredBefore = nowMs - AUTO_SYNC_THROTTLE_MS
    for (const [cachedUserId, syncedAt] of lastAutoSyncAt) {
      if (syncedAt < expiredBefore) {
        lastAutoSyncAt.delete(cachedUserId)
      }
    }
  }

  while (lastAutoSyncAt.size >= MAX_SYNC_CACHE_ENTRIES) {
    const oldestKey = lastAutoSyncAt.keys().next().value
    if (oldestKey === undefined) break
    lastAutoSyncAt.delete(oldestKey)
  }

  lastAutoSyncAt.set(userId, nowMs)
}

export function invalidateFocusSyncCache(userId: string) {
  lastAutoSyncAt.delete(userId)
}

function doneRetentionCutoff(now: Date) {
  return new Date(now.getTime() - DONE_RETENTION_HOURS * 60 * 60 * 1000)
}

function mapTodoRow(row: typeof todos.$inferSelect): TodoItem {
  return {
    id: row.id,
    title: row.title,
    source: row.source as TodoSource,
    kind: (row.kind ?? 'manual') as TodoKind,
    status: (row.status ?? (row.doneAt ? 'done' : 'open')) as TodoStatus,
    href: row.href ?? null,
    dueAt: row.dueAt ?? null,
    priority: row.priority,
    skippedUntil: row.skippedUntil ? row.skippedUntil.toISOString() : null,
    meta: (row.meta as Record<string, unknown> | null) ?? null,
    doneAt: row.doneAt ? row.doneAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }
}

/**
 * Mencatat hari aktif pengguna dari aksi nyata (analisis, CV, tryout, lamaran, review).
 * Catatan manual TIDAK pernah memanggil fungsi ini.
 */
export async function recordActivity(
  userId: string,
  source: ActivitySource,
  occurredAt: Date = new Date(),
  client?: DbClient,
): Promise<boolean> {
  const database = await getDb(client)
  const day = wibDayKey(occurredAt)

  const inserted = await database
    .insert(userActivityDays)
    .values({
      userId,
      day,
      source,
      firstAt: occurredAt,
    })
    .onConflictDoNothing({
      target: [userActivityDays.userId, userActivityDays.day, userActivityDays.source],
    })
    .returning({ day: userActivityDays.day })

  lastAutoSyncAt.delete(userId)
  return inserted.length > 0
}

/**
 * Menandai target fitur pilihan pengguna (`user_feature_target`) selesai secara otomatis
 * ketika aksi nyata di fitur terkait terekam.
 */
export async function markUserFeatureTargetsDone(
  userId: string,
  params: {
    source: Exclude<TodoSource, 'manual'>
    sourceId?: string | null
    targetAction?: 'practice' | 'review' | 'learning' | 'analysis' | 'import' | 'resume' | 'application'
  },
  client?: DbClient,
  now: Date = new Date(),
): Promise<number> {
  const database = await getDb(client)
  const openTargets = await database
    .select({
      id: todos.id,
      sourceId: todos.sourceId,
      meta: todos.meta,
    })
    .from(todos)
    .where(and(
      eq(todos.userId, userId),
      eq(todos.kind, 'user_feature_target'),
      eq(todos.source, params.source),
      eq(todos.status, 'open'),
    ))

  const matchingIds = openTargets
    .filter((row) => {
      if (row.sourceId && row.sourceId !== params.sourceId) {
        return false
      }
      const rowAction = (row.meta as Record<string, unknown> | null)?.targetAction
      if (params.source === 'tryout' && params.targetAction === 'review') {
        return rowAction === 'review'
      }
      if (params.source === 'tryout' && params.targetAction === 'practice') {
        return rowAction !== 'review'
      }
      if (params.source === 'analysis' && params.targetAction === 'import') {
        return rowAction === 'import'
      }
      if (params.source === 'analysis' && params.targetAction === 'analysis') {
        return rowAction !== 'import'
      }
      return true
    })
    .map((row) => row.id)

  if (matchingIds.length === 0) return 0

  await database
    .update(todos)
    .set({ status: 'done', doneAt: now, updatedAt: now })
    .where(inArray(todos.id, matchingIds))

  lastAutoSyncAt.delete(userId)
  return matchingIds.length
}

function mapActivityToTodoMatch(
  source: ActivitySource,
): { todoSource: Exclude<TodoSource, 'manual'>; targetAction?: 'practice' | 'review' | 'analysis' | 'import' } | null {
  switch (source) {
    case 'learning':
      return { todoSource: 'learning' }
    case 'tryout':
      return { todoSource: 'tryout', targetAction: 'practice' }
    case 'review':
      return { todoSource: 'tryout', targetAction: 'review' }
    case 'analysis':
      return { todoSource: 'analysis', targetAction: 'analysis' }
    case 'resume':
      return { todoSource: 'resume' }
    case 'application':
      return { todoSource: 'application' }
    default:
      return null
  }
}

/**
 * Pembungkus aman `recordActivity` untuk dipanggil SETELAH transaksi fitur utama selesai.
 * Juga menutup target fitur (`user_feature_target` / `learning_continue`) yang relevan secara otomatis.
 */
export async function safeRecordActivity(
  userId: string,
  source: ActivitySource,
  occurredAt: Date = new Date(),
  client?: DbClient,
  options?: { sourceId?: string | null },
): Promise<boolean> {
  try {
    const database = await getDb(client)
    const inserted = await recordActivity(userId, source, occurredAt, database)

    const match = mapActivityToTodoMatch(source)
    if (match) {
      await markUserFeatureTargetsDone(
        userId,
        {
          source: match.todoSource,
          sourceId: options?.sourceId ?? undefined,
          targetAction: match.targetAction,
        },
        database,
        occurredAt,
      )
      if (source === 'learning' && options?.sourceId) {
        await markSmartTodosDoneBySource(
          userId,
          { kind: 'learning_continue', sourceId: options.sourceId },
          database,
          occurredAt,
        )
      }
    }

    return inserted
  } catch (error) {
    console.error('[todo.service] safeRecordActivity failed:', {
      userId,
      source,
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}

interface SmartTodoCandidate {
  source: Exclude<TodoSource, 'manual'>
  kind: Exclude<TodoKind, 'manual'>
  dedupeKey: string
  sourceId: string | null
  title: string
  href: string | null
  priority?: boolean
  meta?: Record<string, unknown>
}

function isJsonEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, idx) => isJsonEqual(item, b[idx]))
  }
  const objA = a as Record<string, unknown>
  const objB = b as Record<string, unknown>
  const keysA = Object.keys(objA).filter((k) => objA[k] !== undefined)
  const keysB = Object.keys(objB).filter((k) => objB[k] !== undefined)
  if (keysA.length !== keysB.length) return false
  return keysA.every((key) => Object.prototype.hasOwnProperty.call(objB, key) && isJsonEqual(objA[key], objB[key]))
}

/**
 * Evaluasi cepat tugas CV setelah draft disimpan:
 * - Menandai `fix_cv_bullet` selesai hanya bila deskripsi lolos evaluator (`isBulletFixed`).
 * - Menandai `complete_cv` selesai bila bagian CV terkait sudah terisi.
 * Mengembalikan `true` jika ada tugas `fix_cv_bullet` yang terselesaikan lewat perubahan ini.
 */
export async function reconcileResumeTodosAfterSave(
  userId: string,
  resumeId: string,
  content: ResumeContent,
  _changedExperienceIds: string[],
  client?: DbClient,
  now: Date = new Date(),
): Promise<{ fixedAssignedBullet: boolean }> {
  const database = await getDb(client)
  const openResumeTodos = await database
    .select()
    .from(todos)
    .where(and(
      eq(todos.userId, userId),
      eq(todos.source, 'resume'),
      eq(todos.status, 'open'),
      eq(todos.sourceId, resumeId),
    ))

  if (openResumeTodos.length === 0) {
    return { fixedAssignedBullet: false }
  }

  let fixedAssignedBullet = false
  const missingKeys = new Set(findMissingCoreResumeSections(content).map((s) => s.key))
  const completion = calculateResumeCompletion(content)

  for (const row of openResumeTodos) {
    if (row.kind === 'fix_cv_bullet') {
      const expId = (row.meta as Record<string, unknown> | null)?.experienceId
      if (typeof expId !== 'string') continue

      const exp = content.experiences.find((item) => item.id === expId)
      if (!exp) {
        await database
          .update(todos)
          .set({ status: 'stale', updatedAt: now })
          .where(eq(todos.id, row.id))
        continue
      }

      if (isBulletFixed(exp)) {
        await database
          .update(todos)
          .set({ status: 'done', doneAt: now, updatedAt: now })
          .where(eq(todos.id, row.id))
        fixedAssignedBullet = true
      }
      continue
    }

    if (row.kind === 'complete_cv' && row.dedupeKey) {
      const sectionKey = row.dedupeKey.split(':')[2]
      const stillMissing = sectionKey === 'extra'
        ? completion < 100
        : missingKeys.has(sectionKey as never)

      if (!stillMissing) {
        await database
          .update(todos)
          .set({ status: 'done', doneAt: now, updatedAt: now })
          .where(eq(todos.id, row.id))
      }
    }
  }

  return { fixedAssignedBullet }
}

/**
 * Menjaga seluruh tugas otomatis (7 jenis) tetap sinkron dengan kondisi terbaru pengguna:
 * - Tidak pernah menghapus (`DELETE`) tugas secara diam-diam.
 * - Mengubah `status` menjadi `'done'` saat terselesaikan lewat aksi nyata, atau `'stale'` saat konteks berubah.
 * - Menggunakan `dedupe_key` agar idempoten di setiap siklus sinkron.
 */
export async function syncFocusTasks(
  userId: string,
  client?: DbClient,
  now: Date = new Date(),
) {
  const database = await getDb(client)
  const todayKey = wibDayKey(now)
  const startedAt = Date.now()
  let queryCount = 0
  const trackQuery = () => {
    queryCount += 1
  }

  try {
    const latestVersionSubquery = database
      .select({
        content: resumeVersions.content,
      })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resumes.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1)
      .as('latest_version')

    // --- Data dasar paralel (9 query awal: seluruh smart todo terbuka + ringkasan lintas fitur) ---
    queryCount += 9
    const [
      openSmartTodos,
      completedAnalysesRows,
      userResumeRows,
      importedAnalysisRows,
      tryoutAccessRows,
      completedAttemptsRows,
      activeAppRows,
      learningEnrollmentRows,
      publishedCourseRows,
    ] = await Promise.all([
      database
        .select()
        .from(todos)
        .where(and(
          eq(todos.userId, userId),
          ne(todos.kind, 'manual'),
          eq(todos.status, 'open'),
        )),

      database
        .select({
          id: analyses.id,
          targetRole: analyses.targetRole,
          createdAt: analyses.createdAt,
          result: analyses.result,
          hasDraftSource: sql<boolean>`${analysisHasDraftSource()}`.mapWith(Boolean),
        })
        .from(analyses)
        .where(and(
          eq(analyses.userId, userId),
          eq(analyses.status, 'completed'),
          isNull(analyses.deletedAt),
        ))
        .orderBy(desc(analyses.createdAt))
        .limit(5),

      database
        .select({
          id: resumes.id,
          title: resumes.title,
          sourceAnalysisId: resumes.sourceAnalysisId,
          updatedAt: resumes.updatedAt,
          latestContent: latestVersionSubquery.content,
        })
        .from(resumes)
        .leftJoinLateral(latestVersionSubquery, sql`true`)
        .where(and(eq(resumes.userId, userId), isNull(resumes.deletedAt)))
        .orderBy(desc(resumes.updatedAt))
        .limit(10),

      database
        .selectDistinct({ sourceAnalysisId: resumes.sourceAnalysisId })
        .from(resumes)
        .where(and(
          eq(resumes.userId, userId),
          isNull(resumes.deletedAt),
          isNotNull(resumes.sourceAnalysisId),
        )),

      database
        .select({ id: tryoutModuleAccess.id, accessExpiresAt: tryoutModuleAccess.accessExpiresAt })
        .from(tryoutModuleAccess)
        .where(eq(tryoutModuleAccess.userId, userId)),

      database
        .select({
          id: tryoutAttempts.id,
          examId: tryoutAttempts.examId,
          examSlug: tryoutExams.slug,
          examTitle: tryoutExams.title,
          isRanked: tryoutAttempts.isRanked,
          mode: tryoutExams.mode,
          simulationOpensAt: tryoutExams.simulationOpensAt,
          simulationClosesAt: tryoutExams.simulationClosesAt,
          completedAt: tryoutAttempts.completedAt,
          result: tryoutAttempts.result,
        })
        .from(tryoutAttempts)
        .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
        .where(and(
          eq(tryoutAttempts.userId, userId),
          eq(tryoutAttempts.status, 'completed'),
        ))
        .orderBy(desc(tryoutAttempts.completedAt))
        .limit(5),

      database
        .select({
          id: jobApplications.id,
          companyName: jobApplications.companyName,
          roleTitle: jobApplications.roleTitle,
          stage: jobApplications.stage,
          outcome: jobApplications.outcome,
          appliedAt: jobApplications.appliedAt,
          createdAt: jobApplications.createdAt,
        })
        .from(jobApplications)
        .where(and(
          eq(jobApplications.userId, userId),
          isNull(jobApplications.archivedAt),
        ))
        .orderBy(asc(jobApplications.createdAt)),

      database
        .select({
          enrollmentId: learningEnrollments.id,
          courseId: learningCourses.id,
          courseSlug: learningCourses.slug,
          courseTitle: learningCourses.title,
          courseStatus: learningCourses.status,
          enrollmentStatus: learningEnrollments.status,
          lastOpenedAt: learningEnrollments.lastOpenedAt,
          completedAt: learningEnrollments.completedAt,
          content: learningCourseVersions.content,
          doneLessons: sql<number>`(select count(*)::int from learning_lesson_progress p where p.enrollment_id = ${learningEnrollments.id})`,
          passedQuizzes: sql<number>`(select count(distinct q.quiz_id)::int from learning_quiz_attempts q where q.enrollment_id = ${learningEnrollments.id} and q.passed = true)`,
          lastLessonAt: sql<Date | null>`(select max(p.completed_at) from learning_lesson_progress p where p.enrollment_id = ${learningEnrollments.id})`,
          lastQuizPassAt: sql<Date | null>`(select max(q.submitted_at) from learning_quiz_attempts q where q.enrollment_id = ${learningEnrollments.id} and q.passed = true)`,
        })
        .from(learningEnrollments)
        .innerJoin(learningCourses, eq(learningCourses.id, learningEnrollments.courseId))
        .innerJoin(learningCourseVersions, eq(learningCourseVersions.id, learningEnrollments.courseVersionId))
        .where(eq(learningEnrollments.userId, userId))
        .orderBy(desc(learningEnrollments.lastOpenedAt)),

      database
        .select({ id: learningCourses.id })
        .from(learningCourses)
        .where(eq(learningCourses.status, 'published'))
        .limit(1),
    ])

    const openByKind = new Map<string, Array<typeof todos.$inferSelect>>()
    const openByDedupeKey = new Map<string, typeof todos.$inferSelect>()
    for (const row of openSmartTodos) {
      const group = openByKind.get(row.kind)
      if (group) {
        group.push(row)
      } else {
        openByKind.set(row.kind, [row])
      }
      if (row.dedupeKey) {
        openByDedupeKey.set(row.dedupeKey, row)
      }
    }

    const followUpEligibleApps = activeAppRows.filter(
      (app) => app.outcome === 'active' && (app.stage === 'applied' || app.stage === 'screening'),
    )

    // Query kondisional (0–2 query): cek existence attempt & agregasi event lamaran hanya jika dibutuhkan.
    let hasAnyAttempt = completedAttemptsRows.length > 0
    const eventStatsByApp = new Map<string, { lastOccurredAt: Date | null; followUpCount: number }>()

    const conditionalReads: Promise<void>[] = []
    if (!hasAnyAttempt) {
      trackQuery()
      conditionalReads.push(
        database
          .select({ id: tryoutAttempts.id })
          .from(tryoutAttempts)
          .where(eq(tryoutAttempts.userId, userId))
          .limit(1)
          .then((rows) => {
            hasAnyAttempt = rows.length > 0
          }),
      )
    }

    if (followUpEligibleApps.length > 0) {
      trackQuery()
      conditionalReads.push(
        database
          .select({
            applicationId: applicationEvents.applicationId,
            lastOccurredAt: sql`max(${applicationEvents.occurredAt})`.mapWith(applicationEvents.occurredAt),
            followUpCount: sql<number>`count(*) filter (where ${applicationEvents.eventType} = 'followed_up')::int`,
          })
          .from(applicationEvents)
          .where(inArray(applicationEvents.applicationId, followUpEligibleApps.map((app) => app.id)))
          .groupBy(applicationEvents.applicationId)
          .then((eventStatsRows) => {
            for (const ev of eventStatsRows) {
              eventStatsByApp.set(ev.applicationId, {
                lastOccurredAt: ev.lastOccurredAt ?? null,
                followUpCount: Number(ev.followUpCount ?? 0),
              })
            }
          }),
      )
    }

    if (conditionalReads.length > 0) {
      await Promise.all(conditionalReads)
    }

    const toStaleIds: string[] = []
    const toDoneNowIds: string[] = []
    const toDoneWithCustomAt: Array<{ id: string; doneAt: Date }> = []
    const desiredCandidates: SmartTodoCandidate[] = []

    const hasCompletedAnalysis = completedAnalysesRows.length > 0
    const hasAnyResume = userResumeRows.length > 0
    const hasAnyApplication = activeAppRows.length > 0
    const hasActiveTryoutAccess = tryoutAccessRows.some(
      (row) => row.accessExpiresAt === null || row.accessExpiresAt > now,
    )

    // =========================================================================
    // 1. ONBOARDING (`onboarding:{step}`)
    // =========================================================================
    if (hasCompletedAnalysis) {
      const openOnboarding = openByDedupeKey.get('onboarding:analysis')
      if (openOnboarding) toDoneNowIds.push(openOnboarding.id)
    } else {
      desiredCandidates.push({
        source: 'analysis',
        kind: 'onboarding',
        dedupeKey: 'onboarding:analysis',
        sourceId: null,
        title: 'Analisis CV pertamamu dengan AI',
        href: '/dashboard/analisis-baru',
        priority: true,
        meta: {
          ctaLabel: 'Mulai Analisis',
          helper: 'Unggah CV untuk melihat skor dan prioritas perbaikan per bagian.',
          priorityRank: 10,
        },
      })
    }

    if (hasAnyResume) {
      const openOnboarding = openByDedupeKey.get('onboarding:resume')
      if (openOnboarding) toDoneNowIds.push(openOnboarding.id)
    } else {
      desiredCandidates.push({
        source: 'resume',
        kind: 'onboarding',
        dedupeKey: 'onboarding:resume',
        sourceId: null,
        title: 'Buat draft CV ATS-friendly pertamamu',
        href: '/dashboard/buat-cv',
        priority: false,
        meta: {
          ctaLabel: 'Buka CV Builder',
          helper: 'Mulai dari template profesional atau impor CV PDF lamamu.',
          priorityRank: 20,
        },
      })
    }

    if (hasAnyApplication) {
      const openOnboarding = openByDedupeKey.get('onboarding:application')
      if (openOnboarding) toDoneNowIds.push(openOnboarding.id)
    } else if (hasAnyResume || hasCompletedAnalysis) {
      desiredCandidates.push({
        source: 'application',
        kind: 'onboarding',
        dedupeKey: 'onboarding:application',
        sourceId: null,
        title: 'Catat lamaran kerja pertamamu di Tracker',
        href: '/dashboard/lamaran',
        priority: false,
        meta: {
          ctaLabel: 'Buka Tracker',
          helper: 'Pantau status lamaran dan jadwal follow-up agar tidak terlewat.',
          priorityRank: 30,
        },
      })
    }

    if (hasAnyAttempt) {
      const openOnboarding = openByDedupeKey.get('onboarding:tryout')
      if (openOnboarding) toDoneNowIds.push(openOnboarding.id)
    } else if (hasActiveTryoutAccess || (!hasCompletedAnalysis && !hasAnyResume)) {
      desiredCandidates.push({
        source: 'tryout',
        kind: 'onboarding',
        dedupeKey: 'onboarding:tryout',
        sourceId: null,
        title: 'Coba Tryout SKD untuk mengukur kesiapanmu',
        href: '/dashboard/tryout',
        priority: false,
        meta: {
          ctaLabel: 'Lihat Tryout',
          helper: 'Kerjakan simulasi TWK, TIU, dan TKP untuk melihat peta sub-materimu.',
          priorityRank: 40,
        },
      })
    }

    // =========================================================================
    // 2. IMPORT ANALYSIS (`import_analysis:{analysisId}`)
    // =========================================================================
    const importedAnalysisIds = new Set(
      importedAnalysisRows
        .map((row) => row.sourceAnalysisId)
        .filter((id): id is string => Boolean(id)),
    )

    const latestAnalysis = completedAnalysesRows[0] ?? null
    const draftableLatestAnalysis =
      latestAnalysis && latestAnalysis.hasDraftSource ? latestAnalysis : null
    const openImportTodos = openByKind.get('import_analysis') ?? []

    for (const row of openImportTodos) {
      const aId = row.sourceId ?? row.dedupeKey?.split(':')[1] ?? null
      if (aId && importedAnalysisIds.has(aId)) {
        toDoneNowIds.push(row.id)
      } else if (!draftableLatestAnalysis || aId !== draftableLatestAnalysis.id) {
        toStaleIds.push(row.id)
      }
    }

    if (draftableLatestAnalysis && !importedAnalysisIds.has(draftableLatestAnalysis.id)) {
      desiredCandidates.push({
        source: 'analysis',
        kind: 'import_analysis',
        dedupeKey: `import_analysis:${draftableLatestAnalysis.id}`,
        sourceId: draftableLatestAnalysis.id,
        title: `Buat draft CV dari analisis ${draftableLatestAnalysis.targetRole}`,
        href: `/dashboard/buat-cv?analysisId=${draftableLatestAnalysis.id}`,
        priority: true,
        meta: {
          analysisId: draftableLatestAnalysis.id,
          ctaLabel: 'Impor ke CV Builder',
          helper: 'Draft otomatis membawa target posisi dan detail lowongan dari hasil analisismu.',
          priorityRank: 10,
        },
      })
    }

    // =========================================================================
    // 2B. TODOLIST KESIAPAN CV V5.1 (`analysis_checklist:{analysisId}:{itemKey}`)
    // =========================================================================
    const openChecklistTodos = openByKind.get('analysis_checklist') ?? []
    const latestChecklist = latestAnalysis ? resolveChecklistForAnalysisResult(latestAnalysis.result) : null
    const latestChecklistItems = latestChecklist?.items ?? []
    const latestChecklistByKey = new Map(latestChecklistItems.map((item) => [item.itemKey, item]))

    for (const row of openChecklistTodos) {
      const rowMeta = (row.meta as Record<string, unknown> | null) ?? {}
      const itemKey = typeof rowMeta.itemKey === 'string' ? rowMeta.itemKey : null
      const userPinned = Boolean(rowMeta.userPinned)

      if (latestAnalysis && row.sourceId === latestAnalysis.id) {
        if (itemKey && latestChecklistByKey.get(itemKey)?.done === true) {
          toDoneNowIds.push(row.id)
        }
        continue
      }

      if (latestAnalysis && row.sourceId && row.sourceId !== latestAnalysis.id) {
        const sameRole =
          typeof rowMeta.targetRole === 'string' &&
          rowMeta.targetRole.trim().toLowerCase() === latestAnalysis.targetRole.trim().toLowerCase()
        if (sameRole && itemKey && latestChecklistByKey.get(itemKey)?.done === true) {
          toDoneNowIds.push(row.id)
        } else if (!userPinned) {
          toStaleIds.push(row.id)
        }
      }
    }

    if (latestAnalysis && latestChecklist) {
      const actionableItems = latestChecklistItems.filter((item) => !item.done).slice(0, 5)
      actionableItems.forEach((item, idx) => {
        desiredCandidates.push({
          source: 'analysis',
          kind: 'analysis_checklist',
          dedupeKey: `analysis_checklist:${latestAnalysis.id}:${item.itemKey}`,
          sourceId: latestAnalysis.id,
          title: item.todoTitle,
          href: `/dashboard/analisis/${latestAnalysis.id}${item.targetAnchor || '#todolist-kesiapan-cv'}`,
          priority: item.priorityTier === 'P0' || item.priorityTier === 'P1',
          meta: {
            analysisId: latestAnalysis.id,
            itemKey: item.itemKey,
            targetRole: latestChecklist.targetRole,
            effortLabel: item.effortLabel,
            helper: item.helper,
            ctaLabel: 'Buka Bagian CV',
            priorityRank: 15 + idx,
          },
        })
      })
    }

    // =========================================================================
    // 3 & 4. RESUME: `fix_cv_bullet:{resumeId}:{exp.id}` & `complete_cv:{resumeId}:{section}`
    // =========================================================================
    const openCompleteTodos = openByKind.get('complete_cv') ?? []
    const openCompleteResumeIds = new Set(
      openCompleteTodos.map((row) => row.sourceId).filter((id): id is string => Boolean(id)),
    )
    const completionByResumeId = new Map<string, { missingKeys: Set<string>; completion: number }>()

    let latestResumeWithContent: {
      id: string
      title: string
      content: ResumeContent
      completion: number
      missing: MissingResumeSection[]
    } | null = null
    let unfinishedResumeWithContent: {
      id: string
      title: string
      content: ResumeContent
      completion: number
      missing: MissingResumeSection[]
    } | null = null

    for (const resumeRow of userResumeRows) {
      const needThisResume =
        !latestResumeWithContent ||
        !unfinishedResumeWithContent ||
        openCompleteResumeIds.has(resumeRow.id)
      if (!needThisResume) continue

      const parsed = ResumeContentSchema.safeParse(resumeRow.latestContent)
      if (!parsed.success) continue
      const missing = findMissingCoreResumeSections(parsed.data)
      const completion = calculateResumeCompletion(parsed.data)

      completionByResumeId.set(resumeRow.id, {
        missingKeys: new Set(missing.map((item) => item.key)),
        completion,
      })

      const entry = {
        id: resumeRow.id,
        title: resumeRow.title,
        content: parsed.data,
        completion,
        missing,
      }
      if (!latestResumeWithContent) {
        latestResumeWithContent = entry
      }
      if (completion < 100 && !unfinishedResumeWithContent) {
        unfinishedResumeWithContent = entry
      }
    }

    const openFixTodos = openByKind.get('fix_cv_bullet') ?? []

    if (latestResumeWithContent) {
      const resume = latestResumeWithContent
      const expMap = new Map(resume.content.experiences.map((exp) => [exp.id, exp]))

      for (const row of openFixTodos) {
        if (row.sourceId !== resume.id) {
          toStaleIds.push(row.id)
          continue
        }
        const expId = (row.meta as Record<string, unknown> | null)?.experienceId
        const exp = typeof expId === 'string' ? expMap.get(expId) : undefined

        if (!exp) {
          toStaleIds.push(row.id)
          continue
        }

        if (isBulletFixed(exp)) {
          toDoneNowIds.push(row.id)
        }
      }

      // Buat maksimal 2 tugas fix_cv_bullet dari pengalaman CV terbaru yang butuh penguatan.
      let generatedFixes = 0
      for (const exp of resume.content.experiences) {
        if (generatedFixes >= 2) break
        const evalResult = evaluateExperienceBulletNeedsFix(exp.description)
        if (!evalResult.needsFix) continue

        generatedFixes += 1
        const labelParts = [exp.role.trim(), exp.company.trim()].filter(Boolean)
        const expLabel = labelParts.length > 0 ? ` (${labelParts.join(' · ')})` : ''

        desiredCandidates.push({
          source: 'resume',
          kind: 'fix_cv_bullet',
          dedupeKey: `fix_cv_bullet:${resume.id}:${exp.id}`,
          sourceId: resume.id,
          title: `Perkuat poin pengalaman${expLabel}`,
          href: `/dashboard/buat-cv/${resume.id}?focus=exp:${exp.id}`,
          priority: false,
          meta: {
            experienceId: exp.id,
            ctaLabel: 'Perbaiki Bullet',
            helper: evalResult.reason,
            priorityRank: 15 + generatedFixes,
          },
        })
      }
    } else {
      for (const row of openFixTodos) {
        toStaleIds.push(row.id)
      }
    }

    // `complete_cv:{resumeId}:{section}`
    for (const row of openCompleteTodos) {
      const resumeEval = row.sourceId ? completionByResumeId.get(row.sourceId) : undefined
      if (resumeEval) {
        const sectionKey = row.dedupeKey?.split(':')[2]
        const stillMissing = sectionKey === 'extra'
          ? resumeEval.completion < 100
          : Boolean(sectionKey && resumeEval.missingKeys.has(sectionKey))

        if (!stillMissing) {
          toDoneNowIds.push(row.id)
          continue
        }
      }

      if (!unfinishedResumeWithContent || row.sourceId !== unfinishedResumeWithContent.id) {
        toStaleIds.push(row.id)
      }
    }

    if (unfinishedResumeWithContent) {
      const resume = unfinishedResumeWithContent
      const missing = resume.missing

      if (missing.length > 0) {
        const nextSection = missing[0]!
        desiredCandidates.push({
          source: 'resume',
          kind: 'complete_cv',
          dedupeKey: `complete_cv:${resume.id}:${nextSection.key}`,
          sourceId: resume.id,
          title: `Lengkapi ${nextSection.label} pada ${resume.title}`,
          href: `/dashboard/buat-cv/${resume.id}?step=${nextSection.step}&section=${nextSection.key}`,
          priority: false,
          meta: {
            completionPct: resume.completion,
            ctaLabel: 'Lengkapi CV',
            helper: nextSection.helper,
            priorityRank: 20,
          },
        })
      } else if (resume.completion < 100) {
        desiredCandidates.push({
          source: 'resume',
          kind: 'complete_cv',
          dedupeKey: `complete_cv:${resume.id}:extra`,
          sourceId: resume.id,
          title: `Tambahkan sertifikasi, proyek, atau bahasa di ${resume.title}`,
          href: `/dashboard/buat-cv/${resume.id}?step=3`,
          priority: false,
          meta: {
            completionPct: resume.completion,
            ctaLabel: 'Lengkapi CV',
            helper: `Kelengkapan CV saat ini ${resume.completion}%. Tambahkan bagian pendukung agar mencapai 100%.`,
            priorityRank: 30,
          },
        })
      }
    }

    // =========================================================================
    // 5. TRYOUT WEEKLY (`tryout_weekly:{lastAttemptId}`)
    // =========================================================================
    const latestAttempt = completedAttemptsRows[0] ?? null
    const openWeeklyTodos = openByKind.get('tryout_weekly') ?? []

    if (latestAttempt?.completedAt) {
      const daysSinceLast = diffWibDays(todayKey, wibDayKey(latestAttempt.completedAt))

      for (const row of openWeeklyTodos) {
        const targetAttemptId = row.sourceId ?? row.dedupeKey?.split(':')[1]
        if (targetAttemptId && targetAttemptId !== latestAttempt.id) {
          toDoneWithCustomAt.push({ id: row.id, doneAt: latestAttempt.completedAt })
        }
      }

      if (hasActiveTryoutAccess && daysSinceLast >= 6) {
        desiredCandidates.push({
          source: 'tryout',
          kind: 'tryout_weekly',
          dedupeKey: `tryout_weekly:${latestAttempt.id}`,
          sourceId: latestAttempt.id,
          title: 'Waktunya Tryout SKD mingguan',
          href: '/dashboard/tryout',
          priority: true,
          meta: {
            deadlineLabel: `${daysSinceLast} hari lalu`,
            ctaLabel: 'Mulai Tryout',
            helper: `Latihan terakhirmu ${daysSinceLast} hari lalu. Uji kecepatan dan ketepatanmu lagi.`,
            priorityRank: 12,
          },
        })
      }
    }

    // =========================================================================
    // 6. REVIEW TRYOUT (`review_tryout:{attemptId}:{subtopicSlug}`)
    // =========================================================================
    const openReviewTodos = openByKind.get('review_tryout') ?? []
    const reviewableCompletedAttempts = completedAttemptsRows.filter((attempt) => !isAttemptReviewLocked(
      {
        mode: attempt.mode,
        simulationOpensAt: attempt.simulationOpensAt,
        simulationClosesAt: attempt.simulationClosesAt,
      },
      { isRanked: attempt.isRanked },
      now,
    )).slice(0, 3)
    const latestReviewableAttempt = reviewableCompletedAttempts[0] ?? null

    if (latestReviewableAttempt) {
      // Jika sudah ada attempt selesai lebih baru yang pembahasannya terbuka, review attempt sebelumnya dianggap stale.
      for (const row of openReviewTodos) {
        const targetAttemptId = row.sourceId ?? row.dedupeKey?.split(':')[1]
        if (targetAttemptId && targetAttemptId !== latestReviewableAttempt.id) {
          toStaleIds.push(row.id)
        }
      }

      // Gabungkan statistik sub-materi dari hingga 3 attempt selesai terakhir yang pembahasannya sudah terbuka.
      const aggregated = new Map<string, {
        subtopicSlug: string
        topicSlug: string
        total: number
        points: number
        maxPoints: number
        latestAttemptId: string
        latestExamSlug: string
      }>()

      for (const attempt of reviewableCompletedAttempts) {
        const res = attempt.result as {
          subtopics?: Array<{
            subtopicSlug: string | null
            topicSlug: string
            points: number
            maxPoints: number
            total: number
          }>
        } | null
        if (!Array.isArray(res?.subtopics)) continue

        for (const s of res.subtopics) {
          if (!s.subtopicSlug || s.total <= 0 || s.maxPoints <= 0) continue
          const existing = aggregated.get(s.subtopicSlug)
          if (!existing) {
            aggregated.set(s.subtopicSlug, {
              subtopicSlug: s.subtopicSlug,
              topicSlug: s.topicSlug,
              total: s.total,
              points: s.points,
              maxPoints: s.maxPoints,
              latestAttemptId: attempt.id,
              latestExamSlug: attempt.examSlug,
            })
          } else {
            existing.total += s.total
            existing.points += s.points
            existing.maxPoints += s.maxPoints
          }
        }
      }

      const candidates = Array.from(aggregated.values())
        .filter((s) => s.total >= 6 && s.maxPoints > 0 && s.points / s.maxPoints < 0.85)
        .map((s) => ({ ...s, ratio: s.points / s.maxPoints, pct: Math.round((s.points / s.maxPoints) * 100) }))
        .sort((a, b) => a.ratio - b.ratio)

      const weakest = candidates[0]
      if (weakest) {
        const taxonomy = findSubtopic(weakest.subtopicSlug)
        const label = taxonomy
          ? (taxonomy.groupName ? `${taxonomy.groupName} – ${taxonomy.name}` : taxonomy.name)
          : weakest.subtopicSlug

        desiredCandidates.push({
          source: 'tryout',
          kind: 'review_tryout',
          dedupeKey: `review_tryout:${weakest.latestAttemptId}:${weakest.subtopicSlug}`,
          sourceId: weakest.latestAttemptId,
          title: `Tinjau materi SKD: ${label} (${weakest.pct}%)`,
          href: `/dashboard/tryout/${weakest.latestExamSlug}?attempt=${weakest.latestAttemptId}&subtopic=${encodeURIComponent(weakest.subtopicSlug)}#pembahasan`,
          priority: false,
          meta: {
            attemptId: weakest.latestAttemptId,
            examSlug: weakest.latestExamSlug,
            subtopicSlug: weakest.subtopicSlug,
            topicSlug: weakest.topicSlug,
            ctaLabel: 'Buka Pembahasan',
            helper: 'Pelajari soal yang keliru lalu tekan "Tandai Selesai Review".',
            priorityRank: 25,
          },
        })
      }
    } else {
      for (const row of openReviewTodos) {
        toStaleIds.push(row.id)
      }
    }

    // =========================================================================
    // 7. FOLLOW UP LAMARAN (`follow_up:{applicationId}:{count}`)
    // =========================================================================
    const openFollowUpTodos = openByKind.get('follow_up') ?? []
    const appById = new Map(activeAppRows.map((app) => [app.id, app]))

    for (const row of openFollowUpTodos) {
      const parts = row.dedupeKey?.split(':') ?? []
      const appId = row.sourceId ?? parts[1] ?? ''
      const taskFollowCount = Number(parts[2] ?? '0')
      const app = appById.get(appId)

      if (!app || app.outcome !== 'active' || (app.stage !== 'applied' && app.stage !== 'screening')) {
        toStaleIds.push(row.id)
        continue
      }

      const evStat = eventStatsByApp.get(appId)
      if (evStat && evStat.followUpCount > taskFollowCount) {
        toDoneWithCustomAt.push({ id: row.id, doneAt: evStat.lastOccurredAt ?? now })
      }
    }

    const sevenDaysMs = 7 * 86_400_000
    for (const app of followUpEligibleApps) {
      const evStat = eventStatsByApp.get(app.id) ?? { lastOccurredAt: null, followUpCount: 0 }
      if (evStat.followUpCount >= 2) continue

      const refDate = evStat.lastOccurredAt ?? app.appliedAt ?? app.createdAt
      const elapsedMs = now.getTime() - refDate.getTime()
      if (elapsedMs < sevenDaysMs) continue

      const daysWaiting = Math.max(7, diffWibDays(todayKey, wibDayKey(refDate)))

      desiredCandidates.push({
        source: 'application',
        kind: 'follow_up',
        dedupeKey: `follow_up:${app.id}:${evStat.followUpCount}`,
        sourceId: app.id,
        title: `Follow-up lamaran: ${app.roleTitle} di ${app.companyName}`,
        href: `/dashboard/lamaran?followUp=${app.id}`,
        priority: true,
        meta: {
          applicationId: app.id,
          followUpCount: evStat.followUpCount,
          deadlineLabel: `${daysWaiting} hari menunggu`,
          ctaLabel: 'Catat Follow-up',
          helper: `Belum ada pembaruan ${daysWaiting} hari sejak tahap ${app.stage === 'applied' ? 'Melamar' : 'Screening'}.`,
          priorityRank: 10,
        },
      })
    }

    // =========================================================================
    // 8. KELAS MANDIRI (`onboarding:learning` & `learning_continue:{courseId}:{todayKey}`)
    // =========================================================================
    const hasAnyEnrollment = learningEnrollmentRows.length > 0
    const openLearningOnboarding = openByDedupeKey.get('onboarding:learning')

    if (hasAnyEnrollment) {
      if (openLearningOnboarding) toDoneNowIds.push(openLearningOnboarding.id)
    } else if (publishedCourseRows.length > 0) {
      desiredCandidates.push({
        source: 'learning',
        kind: 'onboarding',
        dedupeKey: 'onboarding:learning',
        sourceId: null,
        title: 'Mulai belajar di Kelas Persiapan pertamamu',
        href: '/dashboard/kelas',
        priority: false,
        meta: {
          ctaLabel: 'Lihat Kelas',
          helper: 'Pelajari materi terarah sesuai ritmemu untuk memperkuat kesiapan.',
          priorityRank: 35,
        },
      })
    }

    const enrollmentByCourseId = new Map(learningEnrollmentRows.map((row) => [row.courseId, row]))
    const openLearningContinue = openByKind.get('learning_continue') ?? []
    const getCourseLastProgressAt = (row: (typeof learningEnrollmentRows)[number]): Date | null => {
      const dates = [row.lastLessonAt, row.lastQuizPassAt, row.completedAt]
        .map((v) => (v instanceof Date ? v : v ? new Date(v) : null))
        .filter((d): d is Date => Boolean(d && !Number.isNaN(d.getTime())))
      if (dates.length === 0) return null
      return dates.reduce((latest, current) => (current > latest ? current : latest))
    }

    for (const row of openLearningContinue) {
      const parts = row.dedupeKey?.split(':') ?? []
      const courseId = row.sourceId ?? parts[1] ?? ''
      const rowDay = parts[2] ?? ''
      const enrollment = enrollmentByCourseId.get(courseId)

      if (!enrollment || enrollment.courseStatus !== 'published') {
        toStaleIds.push(row.id)
        continue
      }

      const lastProg = getCourseLastProgressAt(enrollment)
      if (enrollment.enrollmentStatus === 'completed' || (lastProg && lastProg >= row.createdAt)) {
        toDoneWithCustomAt.push({ id: row.id, doneAt: lastProg ?? now })
        continue
      }

      if (rowDay && rowDay !== todayKey) {
        toStaleIds.push(row.id)
      }
    }

    const activeCourse = learningEnrollmentRows.find(
      (row) => row.enrollmentStatus === 'active' && row.courseStatus === 'published',
    )
    if (activeCourse) {
      const lastProg = getCourseLastProgressAt(activeCourse)
      const progressedToday = Boolean(lastProg && wibDayKey(lastProg) === todayKey)
      const content = activeCourse.content as LearningContent | null
      const totalItems = (content?.modules ?? []).reduce(
        (acc, mod) => acc + (mod.lessons?.length ?? 0) + (mod.quiz ? 1 : 0),
        0,
      )
      const doneItems = Number(activeCourse.doneLessons ?? 0) + Number(activeCourse.passedQuizzes ?? 0)
      const completionPct = totalItems > 0 ? Math.min(100, Math.round((doneItems / totalItems) * 100)) : 0

      if (!progressedToday && (totalItems === 0 || doneItems < totalItems)) {
        desiredCandidates.push({
          source: 'learning',
          kind: 'learning_continue',
          dedupeKey: `learning_continue:${activeCourse.courseId}:${todayKey}`,
          sourceId: activeCourse.courseId,
          title: `Lanjutkan kelas: ${activeCourse.courseTitle}`,
          href: `/dashboard/kelas/${activeCourse.courseSlug}`,
          priority: false,
          meta: {
            completionPct,
            ctaLabel: 'Lanjut Belajar',
            helper: totalItems > 0
              ? `Selesaikan 1 materi atau kuis (${doneItems}/${totalItems} selesai).`
              : 'Lanjutkan 1 materi atau kuis di kelas ini hari ini.',
            priorityRank: 22,
          },
        })
      }
    }

    // =========================================================================
    // 9. REKONSILIASI CADANGAN TARGET FITUR PILIHAN PENGGUNA (`user_feature_target`)
    // =========================================================================
    const openFeatureTargets = openByKind.get('user_feature_target') ?? []
    for (const row of openFeatureTargets) {
      const targetAction = (row.meta as Record<string, unknown> | null)?.targetAction
      if (row.source === 'learning') {
        const match = row.sourceId
          ? learningEnrollmentRows.find((e) => e.courseId === row.sourceId)
          : null
        const latestLearningAt = row.sourceId
          ? (match ? getCourseLastProgressAt(match) : null)
          : learningEnrollmentRows
              .map(getCourseLastProgressAt)
              .filter((d): d is Date => Boolean(d))
              .sort((a, b) => b.getTime() - a.getTime())[0] ?? null
        if (latestLearningAt && latestLearningAt >= row.createdAt) {
          toDoneWithCustomAt.push({ id: row.id, doneAt: latestLearningAt })
        }
      } else if (row.source === 'tryout' && targetAction !== 'review') {
        const match = row.sourceId
          ? completedAttemptsRows.find((a) => a.examId === row.sourceId)
          : completedAttemptsRows[0]
        if (match?.completedAt && match.completedAt >= row.createdAt) {
          toDoneWithCustomAt.push({ id: row.id, doneAt: match.completedAt })
        }
      } else if (row.source === 'analysis') {
        if (targetAction === 'import') {
          if (row.sourceId && importedAnalysisIds.has(row.sourceId)) {
            toDoneNowIds.push(row.id)
          }
        } else {
          const match = completedAnalysesRows[0]
          if (match && match.createdAt >= row.createdAt) {
            toDoneWithCustomAt.push({ id: row.id, doneAt: match.createdAt })
          }
        }
      } else if (row.source === 'resume') {
        const match = row.sourceId
          ? userResumeRows.find((r) => r.id === row.sourceId)
          : userResumeRows[0]
        if (match && match.updatedAt >= row.createdAt) {
          toDoneWithCustomAt.push({ id: row.id, doneAt: match.updatedAt })
        }
      } else if (row.source === 'application') {
        let latestAppAt: Date | null = null
        if (row.sourceId) {
          const appMatch = activeAppRows.find((a) => a.id === row.sourceId)
          const evStat = eventStatsByApp.get(row.sourceId)
          const candidates = [appMatch?.createdAt, evStat?.lastOccurredAt].filter(
            (d): d is Date => Boolean(d),
          )
          latestAppAt = candidates.sort((a, b) => b.getTime() - a.getTime())[0] ?? null
        } else {
          const candidates = [
            ...activeAppRows.map((a) => a.createdAt),
            ...[...eventStatsByApp.values()].map((s) => s.lastOccurredAt),
          ].filter((d): d is Date => Boolean(d))
          latestAppAt = candidates.sort((a, b) => b.getTime() - a.getTime())[0] ?? null
        }
        if (latestAppAt && latestAppAt >= row.createdAt) {
          toDoneWithCustomAt.push({ id: row.id, doneAt: latestAppAt })
        }
      }
    }

    // =========================================================================
    // EKSEKUSI BATCH PENULISAN
    // =========================================================================
    const closingIds = new Set<string>([
      ...toStaleIds,
      ...toDoneNowIds,
      ...toDoneWithCustomAt.map((item) => item.id),
    ])

    const candidateByDedupeKey = new Map<string, SmartTodoCandidate>()
    for (const candidate of desiredCandidates) {
      if (!candidateByDedupeKey.has(candidate.dedupeKey)) {
        candidateByDedupeKey.set(candidate.dedupeKey, candidate)
      }
    }

    const toInsertValues: Array<typeof todos.$inferInsert> = []
    const toUpdateCandidates: Array<{
      id: string
      title: string
      href: string | null
      priority: boolean
      sourceId: string | null
      mergedMeta: Record<string, unknown>
    }> = []

    for (const candidate of candidateByDedupeKey.values()) {
      const nextTitle = candidate.title.slice(0, 200)
      const nextHref = candidate.href ?? null
      const nextSourceId = candidate.sourceId ?? null
      const existing = openByDedupeKey.get(candidate.dedupeKey)

      if (!existing) {
        toInsertValues.push({
          userId,
          source: candidate.source,
          kind: candidate.kind,
          dedupeKey: candidate.dedupeKey,
          sourceId: nextSourceId,
          title: nextTitle,
          href: nextHref,
          priority: Boolean(candidate.priority),
          status: 'open',
          meta: candidate.meta ?? {},
          createdAt: now,
          updatedAt: now,
        })
        continue
      }

      if (closingIds.has(existing.id) || existing.status !== 'open') {
        continue
      }

      const nextPriority = candidate.priority ?? existing.priority
      const prevMeta = (existing.meta as Record<string, unknown> | null) ?? {}
      // Pertahankan state pemilihan harian (`pickedOn`, `pickedOrder`, `pickedExtra`).
      const mergedMeta: Record<string, unknown> = {
        ...prevMeta,
        ...(candidate.meta ?? {}),
      }
      if (prevMeta.pickedOn !== undefined) mergedMeta.pickedOn = prevMeta.pickedOn
      if (prevMeta.pickedOrder !== undefined) mergedMeta.pickedOrder = prevMeta.pickedOrder
      if (prevMeta.pickedExtra !== undefined) mergedMeta.pickedExtra = prevMeta.pickedExtra

      const hasChanged =
        existing.title !== nextTitle ||
        (existing.href ?? null) !== nextHref ||
        existing.priority !== nextPriority ||
        (existing.sourceId ?? null) !== nextSourceId ||
        !isJsonEqual(prevMeta, mergedMeta)

      if (hasChanged) {
        toUpdateCandidates.push({
          id: existing.id,
          title: nextTitle,
          href: nextHref,
          priority: nextPriority,
          sourceId: nextSourceId,
          mergedMeta,
        })
      }
    }

    const writePromises: Array<PromiseLike<unknown>> = []

    if (toStaleIds.length > 0) {
      trackQuery()
      writePromises.push(
        database
          .update(todos)
          .set({ status: 'stale', updatedAt: now })
          .where(inArray(todos.id, toStaleIds)),
      )
    }

    if (toDoneNowIds.length > 0) {
      trackQuery()
      writePromises.push(
        database
          .update(todos)
          .set({ status: 'done', doneAt: now, updatedAt: now })
          .where(inArray(todos.id, toDoneNowIds)),
      )
    }

    if (toDoneWithCustomAt.length > 0) {
      const customDoneByMs = new Map<number, { doneAt: Date; ids: string[] }>()
      for (const item of toDoneWithCustomAt) {
        const ms = item.doneAt.getTime()
        const group = customDoneByMs.get(ms)
        if (group) {
          group.ids.push(item.id)
        } else {
          customDoneByMs.set(ms, { doneAt: item.doneAt, ids: [item.id] })
        }
      }

      for (const group of customDoneByMs.values()) {
        trackQuery()
        writePromises.push(
          database
            .update(todos)
            .set({ status: 'done', doneAt: group.doneAt, updatedAt: now })
            .where(inArray(todos.id, group.ids)),
        )
      }
    }

    if (toInsertValues.length > 0) {
      trackQuery()
      writePromises.push(
        database
          .insert(todos)
          .values(toInsertValues)
          .onConflictDoNothing(),
      )
    }

    for (const item of toUpdateCandidates) {
      trackQuery()
      writePromises.push(
        database
          .update(todos)
          .set({
            title: item.title,
            href: item.href,
            priority: item.priority,
            sourceId: item.sourceId,
            meta: item.mergedMeta,
            updatedAt: now,
          })
          .where(and(
            eq(todos.id, item.id),
            eq(todos.status, 'open'),
            sql`(${todos.title}, ${todos.href}, ${todos.priority}, ${todos.sourceId}, ${todos.meta})
                IS DISTINCT FROM
                (${item.title}::text, ${item.href}::text, ${item.priority}::boolean, ${item.sourceId}::uuid, ${JSON.stringify(item.mergedMeta)}::jsonb)`,
          )),
      )
    }

    if (writePromises.length > 0) {
      await Promise.all(writePromises)
    }
  } finally {
    console.info('[todo.service] syncFocusTasks', {
      userId,
      queries: queryCount,
      elapsedMs: Date.now() - startedAt,
    })
  }
}

/**
 * Membaca seluruh riwayat hari aktif pengguna dari `user_activity_days`
 * dan menghitung streak WIB beserta jeda mingguan secara murni tanpa efek samping sinkronisasi.
 */
export async function readStreak(
  userId: string,
  client?: DbClient,
  now: Date = new Date(),
): Promise<StreakSummary> {
  const database = await getDb(client)
  const todayKey = wibDayKey(now)

  const activityDayRows = await database
    .selectDistinct({ day: userActivityDays.day })
    .from(userActivityDays)
    .where(and(eq(userActivityDays.userId, userId), lte(userActivityDays.day, todayKey)))
    .orderBy(asc(userActivityDays.day))

  return calculateWibStreak(
    activityDayRows.map((row) => String(row.day)),
    todayKey,
  )
}

function emptyFeatureCatalog(): FocusFeatureCatalog {
  return {
    courses: [],
    tryouts: [],
    resumes: [],
    latestAnalysis: null,
    latestReviewAttempt: null,
  }
}

/**
 * Mengambil ringkasan katalog fitur yang bisa dipilih pengguna pada Quick-Add Target Fokus.
 */
export async function getFocusFeatureCatalog(
  userId: string,
  database: DbClient,
): Promise<FocusFeatureCatalog> {
  try {
    const [
      enrollments,
      publishedCourses,
      publishedExams,
      accessRows,
      completedAttempts,
      userResumes,
      latestAnalysisRows,
    ] = await Promise.all([
      database
        .select({
          courseId: learningEnrollments.courseId,
          status: learningEnrollments.status,
          content: learningCourseVersions.content,
          doneLessons: sql<number>`(select count(*)::int from learning_lesson_progress p where p.enrollment_id = ${learningEnrollments.id})`,
          passedQuizzes: sql<number>`(select count(distinct q.quiz_id)::int from learning_quiz_attempts q where q.enrollment_id = ${learningEnrollments.id} and q.passed = true)`,
        })
        .from(learningEnrollments)
        .innerJoin(learningCourseVersions, eq(learningCourseVersions.id, learningEnrollments.courseVersionId))
        .where(eq(learningEnrollments.userId, userId)),

      database
        .select({
          id: learningCourses.id,
          slug: learningCourses.slug,
          title: learningCourses.title,
        })
        .from(learningCourses)
        .where(eq(learningCourses.status, 'published'))
        .orderBy(desc(learningCourses.updatedAt))
        .limit(8),

      database
        .select({
          id: tryoutExams.id,
          slug: tryoutExams.slug,
          title: tryoutExams.title,
          accessType: tryoutExams.accessType,
        })
        .from(tryoutExams)
        .where(eq(tryoutExams.status, 'published'))
        .orderBy(desc(tryoutExams.updatedAt))
        .limit(8),

      database
        .select({ examId: tryoutModuleAccess.examId, accessExpiresAt: tryoutModuleAccess.accessExpiresAt })
        .from(tryoutModuleAccess)
        .where(eq(tryoutModuleAccess.userId, userId)),

      database
        .select({
          id: tryoutAttempts.id,
          examId: tryoutAttempts.examId,
          examTitle: tryoutExams.title,
          isRanked: tryoutAttempts.isRanked,
          mode: tryoutExams.mode,
          simulationOpensAt: tryoutExams.simulationOpensAt,
          simulationClosesAt: tryoutExams.simulationClosesAt,
        })
        .from(tryoutAttempts)
        .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
        .where(and(eq(tryoutAttempts.userId, userId), eq(tryoutAttempts.status, 'completed')))
        .orderBy(desc(tryoutAttempts.completedAt))
        .limit(5),

      database
        .select({ id: resumes.id, title: resumes.title })
        .from(resumes)
        .where(and(eq(resumes.userId, userId), isNull(resumes.deletedAt)))
        .orderBy(desc(resumes.updatedAt))
        .limit(4),

      database
        .select({
          id: analyses.id,
          targetRole: analyses.targetRole,
          hasDraftSource: sql<boolean>`${analysisHasDraftSource()}`.mapWith(Boolean),
        })
        .from(analyses)
        .where(and(
          eq(analyses.userId, userId),
          eq(analyses.status, 'completed'),
          isNull(analyses.deletedAt),
        ))
        .orderBy(desc(analyses.createdAt))
        .limit(1),
    ])

    const enrollmentMap = new Map(enrollments.map((e) => [e.courseId, e]))
    const courses = publishedCourses
      .map((course) => {
        const enr = enrollmentMap.get(course.id)
        const content = enr?.content as LearningContent | undefined
        const totalCount = (content?.modules ?? []).reduce(
          (acc, mod) => acc + (mod.lessons?.length ?? 0) + (mod.quiz ? 1 : 0),
          0,
        )
        const doneCount = enr ? Number(enr.doneLessons ?? 0) + Number(enr.passedQuizzes ?? 0) : 0
        const status: 'active' | 'completed' | 'available' = !enr
          ? 'available'
          : enr.status === 'completed'
            ? 'completed'
            : 'active'
        return {
          id: course.id,
          slug: course.slug,
          title: course.title,
          enrolled: Boolean(enr),
          status,
          doneCount,
          totalCount,
        }
      })
      .sort((a, b) => {
        const order = { active: 0, available: 1, completed: 2 }
        return order[a.status] - order[b.status]
      })
      .slice(0, 5)

    const now = new Date()
    const accessibleExamIds = new Set(
      accessRows
        .filter((row) => row.examId && (row.accessExpiresAt === null || row.accessExpiresAt > now))
        .map((row) => row.examId as string),
    )
    const completedExamIds = new Set(completedAttempts.map((a) => a.examId))

    const tryouts = publishedExams
      .map((exam) => ({
        id: exam.id,
        slug: exam.slug,
        title: exam.title,
        accessible: exam.accessType === 'free' || accessibleExamIds.has(exam.id),
        hasCompleted: completedExamIds.has(exam.id),
      }))
      .slice(0, 5)

    const reviewableAttempt = completedAttempts.find((attempt) => !isAttemptReviewLocked(
      {
        mode: attempt.mode,
        simulationOpensAt: attempt.simulationOpensAt,
        simulationClosesAt: attempt.simulationClosesAt,
      },
      { isRanked: attempt.isRanked },
      now,
    ))

    const latestAnalysisRow = latestAnalysisRows[0]
    const latestAnalysis = latestAnalysisRow?.hasDraftSource
      ? { id: latestAnalysisRow.id, targetRole: latestAnalysisRow.targetRole }
      : null

    return {
      courses,
      tryouts,
      resumes: userResumes,
      latestAnalysis,
      latestReviewAttempt: reviewableAttempt
        ? { attemptId: reviewableAttempt.id, examTitle: reviewableAttempt.examTitle }
        : null,
    }
  } catch (error) {
    console.error('[todo.service] getFocusFeatureCatalog failed:', error instanceof Error ? error.message : error)
    return emptyFeatureCatalog()
  }
}

/**
 * Mengambil seluruh ringkasan "Fokus Hari Ini", slot harian yang stabil (`meta.pickedOn`),
 * status streak WIB dengan 1 jeda mingguan, catatan pribadi manual, dan katalog Quick-Add fitur.
 */
export async function getFocusDashboardOverview(
  userId: string,
  client?: DbClient,
  options?: { forceSync?: boolean; now?: Date },
): Promise<{
  todayKey: string
  progress: { completed: number; total: number; percent: number }
  streak: StreakSummary
  focusItems: TodoItem[]
  remainingFocusCount: number
  extraAvailable: boolean
  cvReadinessItems: TodoItem[]
  recentDoneCvReadiness: TodoItem[]
  manualItems: TodoItem[]
  recentDoneManual: TodoItem[]
  featureCatalog: FocusFeatureCatalog
}> {
  const database = await getDb(client)
  const now = options?.now ?? new Date()
  const todayKey = wibDayKey(now)
  const startTodayWib = wibStartOfDay(todayKey)
  const lastSync = lastAutoSyncAt.get(userId) ?? 0

  if (options?.forceSync || now.getTime() - lastSync >= AUTO_SYNC_THROTTLE_MS) {
    setLastAutoSyncAt(userId, now.getTime())
    try {
      await syncFocusTasks(userId, database, now)
    } catch (error) {
      lastAutoSyncAt.delete(userId)
      console.error('[todo.service] syncFocusTasks failed:', error instanceof Error ? error.message : error)
    }
  }

  const [smartRows, manualOpenRows, manualDoneRows, streak, featureCatalog] = await Promise.all([
    database
      .select()
      .from(todos)
      .where(and(
        eq(todos.userId, userId),
        ne(todos.kind, 'manual'),
        or(
          eq(todos.status, 'open'),
          and(eq(todos.status, 'done'), gte(todos.doneAt, startTodayWib)),
        ),
      ))
      .orderBy(asc(todos.createdAt)),

    database
      .select()
      .from(todos)
      .where(and(
        eq(todos.userId, userId),
        eq(todos.kind, 'manual'),
        eq(todos.status, 'open'),
      ))
      .orderBy(desc(todos.priority), sql`${todos.dueAt} asc nulls last`, asc(todos.createdAt))
      .limit(20),

    database
      .select()
      .from(todos)
      .where(and(
        eq(todos.userId, userId),
        eq(todos.kind, 'manual'),
        eq(todos.status, 'done'),
        gte(todos.doneAt, doneRetentionCutoff(now)),
      ))
      .orderBy(desc(todos.doneAt))
      .limit(10),

    readStreak(userId, database, now),
    getFocusFeatureCatalog(userId, database),
  ])

  const isNotSkipped = (row: typeof todos.$inferSelect) =>
    !row.skippedUntil || row.skippedUntil <= now

  const focusSmartRows = smartRows.filter((row) => row.kind !== 'analysis_checklist')
  const cvReadinessOpenRows = smartRows
    .filter((row) => row.kind === 'analysis_checklist' && row.status === 'open')
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority ? -1 : 1
      return a.createdAt.getTime() - b.createdAt.getTime()
    })
  const cvReadinessDoneRows = smartRows
    .filter((row) => row.kind === 'analysis_checklist' && row.status === 'done')
    .sort((a, b) => (b.doneAt?.getTime() ?? 0) - (a.doneAt?.getTime() ?? 0))

  // Slot yang sudah dipilih hari ini (termasuk yang selesai hari ini) agar urutan & pembagi persen tidak bergeser.
  // Target fitur pilihan user (`user_feature_target`) bersifat lintas hari sampai diselesaikan/dibatalkan.
  const pickedToday = focusSmartRows.filter((row) => {
    if (row.kind === 'user_feature_target') {
      if (row.status === 'open') return isNotSkipped(row)
      return row.status === 'done' && Boolean(row.doneAt && row.doneAt >= startTodayWib)
    }
    const pickedOn = (row.meta as Record<string, unknown> | null)?.pickedOn
    if (pickedOn !== todayKey) return false
    if (row.status === 'open') return isNotSkipped(row)
    return row.status === 'done'
  })

  const pickedIdSet = new Set(pickedToday.map((r) => r.id))
  const unpickedEligibleOpen = focusSmartRows.filter(
    (row) =>
      row.kind !== 'user_feature_target' &&
      row.status === 'open' &&
      isNotSkipped(row) &&
      !pickedIdSet.has(row.id),
  )

  const autoPickedRows = pickedToday.filter((row) => row.kind !== 'user_feature_target')

  if (autoPickedRows.length < DAILY_FOCUS_LIMIT && unpickedEligibleOpen.length > 0) {
    const existingSourceCounts: Partial<Record<TodoSource, number>> = {}
    let maxOrder = -1
    for (const row of autoPickedRows) {
      const src = row.source as TodoSource
      existingSourceCounts[src] = (existingSourceCounts[src] ?? 0) + 1
    }
    for (const row of pickedToday) {
      const ord = (row.meta as Record<string, unknown> | null)?.pickedOrder
      if (typeof ord === 'number' && ord > maxOrder) maxOrder = ord
    }

    const candidates = unpickedEligibleOpen.map((row) => ({
      ...row,
      source: row.source as TodoSource,
      kind: row.kind as TodoKind,
      meta: (row.meta as Record<string, unknown> | null) ?? null,
    }))

    const slotsNeeded = DAILY_FOCUS_LIMIT - autoPickedRows.length
    const newlyPicked = selectDailyFocusCandidates(candidates, slotsNeeded, existingSourceCounts)

    if (newlyPicked.length > 0) {
      const pickedWithOrder = newlyPicked.map((row, idx) => ({
        row,
        order: maxOrder + 1 + idx,
      }))
      const orderCaseBranches = sql.join(
        pickedWithOrder.map(({ row, order }) => sql`WHEN ${todos.id} = ${row.id}::uuid THEN ${order}::int`),
        sql` `,
      )

      await database
        .update(todos)
        .set({
          meta: sql`COALESCE(${todos.meta}, '{}'::jsonb) || jsonb_build_object(
            'pickedOn', ${todayKey}::text,
            'pickedOrder', (CASE ${orderCaseBranches} ELSE 0 END)::int,
            'pickedExtra', false::boolean
          )`,
          updatedAt: now,
        })
        .where(and(
          eq(todos.userId, userId),
          inArray(todos.id, pickedWithOrder.map((p) => p.row.id)),
        ))

      for (const { row, order } of pickedWithOrder) {
        const updatedMeta: Record<string, unknown> = {
          ...(row.meta ?? {}),
          pickedOn: todayKey,
          pickedOrder: order,
          pickedExtra: false,
        }
        row.meta = updatedMeta
        pickedToday.push({ ...row, meta: updatedMeta })
        pickedIdSet.add(row.id)
      }
    }
  }

  pickedToday.sort((a, b) => {
    const oa = typeof (a.meta as Record<string, unknown> | null)?.pickedOrder === 'number'
      ? Number((a.meta as Record<string, unknown>).pickedOrder)
      : 999
    const ob = typeof (b.meta as Record<string, unknown> | null)?.pickedOrder === 'number'
      ? Number((b.meta as Record<string, unknown>).pickedOrder)
      : 999
    return oa - ob
  })

  const totalPicked = pickedToday.length
  const completedPicked = pickedToday.filter((r) => r.status === 'done').length
  const percent = totalPicked === 0 ? 0 : Math.round((completedPicked / totalPicked) * 100)

  const remainingOpenSmart = focusSmartRows.filter(
    (row) => row.status === 'open' && isNotSkipped(row) && !pickedIdSet.has(row.id),
  )

  return {
    todayKey,
    progress: {
      completed: completedPicked,
      total: totalPicked,
      percent,
    },
    streak,
    focusItems: pickedToday.map(mapTodoRow),
    remainingFocusCount: remainingOpenSmart.length,
    extraAvailable: remainingOpenSmart.length > 0,
    cvReadinessItems: cvReadinessOpenRows.map(mapTodoRow),
    recentDoneCvReadiness: cvReadinessDoneRows.map(mapTodoRow),
    manualItems: manualOpenRows.map(mapTodoRow),
    recentDoneManual: manualDoneRows.map(mapTodoRow),
    featureCatalog,
  }
}

export async function pickExtraFocusTodo(
  userId: string,
  client?: DbClient,
  now: Date = new Date(),
): Promise<TodoItem | null> {
  const database = await getDb(client)
  const todayKey = wibDayKey(now)
  const isNotSkipped = (row: typeof todos.$inferSelect) =>
    !row.skippedUntil || row.skippedUntil <= now

  const openRows = await database
    .select()
    .from(todos)
    .where(and(
      eq(todos.userId, userId),
      ne(todos.kind, 'manual'),
      ne(todos.kind, 'analysis_checklist'),
      eq(todos.status, 'open'),
    ))

  const pickedToday = openRows.filter(
    (row) => (row.meta as Record<string, unknown> | null)?.pickedOn === todayKey && isNotSkipped(row),
  )

  let maxOrder = pickedToday.length - 1
  for (const row of pickedToday) {
    const ord = (row.meta as Record<string, unknown> | null)?.pickedOrder
    if (typeof ord === 'number' && ord > maxOrder) maxOrder = ord
  }

  const pickedIds = new Set(pickedToday.map((r) => r.id))
  const unpicked = openRows
    .filter((row) => isNotSkipped(row) && !pickedIds.has(row.id))
    .map((row) => ({
      ...row,
      source: row.source as TodoSource,
      kind: row.kind as TodoKind,
      meta: (row.meta as Record<string, unknown> | null) ?? null,
    }))

  if (unpicked.length === 0) return null

  const picked = selectDailyFocusCandidates(unpicked, 1)[0] ?? unpicked[0]!
  const updatedMeta: Record<string, unknown> = {
    ...(picked.meta ?? {}),
    pickedOn: todayKey,
    pickedOrder: maxOrder + 1,
    pickedExtra: true,
  }

  const [updated] = await database
    .update(todos)
    .set({ meta: updatedMeta, updatedAt: now })
    .where(and(eq(todos.id, picked.id), eq(todos.userId, userId), eq(todos.status, 'open')))
    .returning()

  return updated ? mapTodoRow(updated) : null
}

/**
 * Menunda (snooze) tugas pintar selama 3 hari tanpa mengubah `status` (tetap `'open'`).
 */
export async function skipTodo(
  userId: string,
  todoId: string,
  days: number = SKIP_DAYS,
  client?: DbClient,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'forbidden' }> {
  const database = await getDb(client)
  const [current] = await database
    .select({ id: todos.id, kind: todos.kind, source: todos.source, status: todos.status, meta: todos.meta })
    .from(todos)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .limit(1)

  if (!current) return { ok: false, reason: 'not_found' }
  if (current.kind === 'manual' || current.source === 'manual' || current.status !== 'open') {
    return { ok: false, reason: 'forbidden' }
  }

  const nextMeta = { ...((current.meta as Record<string, unknown> | null) ?? {}) }
  delete nextMeta.pickedOn
  delete nextMeta.pickedOrder
  delete nextMeta.pickedExtra

  await database
    .update(todos)
    .set({
      skippedUntil: new Date(now.getTime() + days * 86_400_000),
      meta: nextMeta,
      updatedAt: now,
    })
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))

  return { ok: true }
}

/**
 * Menutup tugas pintar secara permanen (`status = 'stale'`) saat pengguna menekan "Sudah sesuai".
 * Tidak memanggil `recordActivity` dan menjaga `dedupe_key` agar tugas tidak muncul lagi.
 */
export async function dismissTodo(
  userId: string,
  todoId: string,
  client?: DbClient,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'forbidden_manual' | 'not_open' }> {
  const database = await getDb(client)
  const [current] = await database
    .select({ id: todos.id, kind: todos.kind, source: todos.source, status: todos.status, meta: todos.meta })
    .from(todos)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .limit(1)

  if (!current) return { ok: false, reason: 'not_found' }
  if (current.kind === 'manual' || current.source === 'manual') {
    return { ok: false, reason: 'forbidden_manual' }
  }
  if (current.status !== 'open') {
    return { ok: false, reason: 'not_open' }
  }

  const nextMeta = { ...((current.meta as Record<string, unknown> | null) ?? {}) }
  delete nextMeta.pickedOn
  delete nextMeta.pickedOrder
  delete nextMeta.pickedExtra

  await database
    .update(todos)
    .set({
      status: 'stale',
      skippedUntil: null,
      meta: nextMeta,
      updatedAt: now,
    })
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))

  return { ok: true }
}

/**
 * Menandai tugas pintar lintas fitur selesai dari endpoint fitur terkait
 * (mis. `review_tryout` dari halaman pembahasan tryout, atau `follow_up` dari tracker).
 */
export async function markSmartTodosDoneBySource(
  userId: string,
  params: {
    kind: Exclude<TodoKind, 'manual'>
    sourceId?: string
    dedupeKeyPrefix?: string
  },
  client?: DbClient,
  now: Date = new Date(),
): Promise<number> {
  const database = await getDb(client)
  const conditions = [
    eq(todos.userId, userId),
    eq(todos.kind, params.kind),
    eq(todos.status, 'open'),
  ]
  if (params.sourceId) {
    conditions.push(eq(todos.sourceId, params.sourceId))
  }

  const openRows = await database
    .select({ id: todos.id, dedupeKey: todos.dedupeKey })
    .from(todos)
    .where(and(...conditions))

  const matchingIds = openRows
    .filter((row) => !params.dedupeKeyPrefix || (row.dedupeKey?.startsWith(params.dedupeKeyPrefix) ?? false))
    .map((row) => row.id)

  if (matchingIds.length === 0) return 0

  await database
    .update(todos)
    .set({ status: 'done', doneAt: now, updatedAt: now })
    .where(inArray(todos.id, matchingIds))

  lastAutoSyncAt.delete(userId)
  return matchingIds.length
}

export async function addFeatureTargetTodo(
  userId: string,
  input: { action: FeatureTargetAction; targetId?: string | null; priority?: boolean },
  client?: DbClient,
  now: Date = new Date(),
): Promise<{ ok: true; todoId: string; alreadyExists?: boolean } | { ok: false; reason: 'invalid_target' }> {
  const database = await getDb(client)
  const todayKey = wibDayKey(now)
  const targetId = input.targetId ?? null

  let resolved: {
    source: Exclude<TodoSource, 'manual'>
    sourceId: string | null
    title: string
    href: string
    ctaLabel: string
    helper: string
    targetAction: 'practice' | 'review' | 'learning' | 'analysis' | 'import' | 'resume' | 'application'
  } | null = null

  switch (input.action) {
    case 'learning_course': {
      if (!targetId) return { ok: false, reason: 'invalid_target' }
      const [course] = await database
        .select({ id: learningCourses.id, slug: learningCourses.slug, title: learningCourses.title, status: learningCourses.status })
        .from(learningCourses)
        .where(eq(learningCourses.id, targetId))
        .limit(1)
      if (!course || course.status !== 'published') return { ok: false, reason: 'invalid_target' }

      const [enr] = await database
        .select({ id: learningEnrollments.id })
        .from(learningEnrollments)
        .where(and(eq(learningEnrollments.userId, userId), eq(learningEnrollments.courseId, course.id)))
        .limit(1)

      resolved = {
        source: 'learning',
        sourceId: course.id,
        title: `${enr ? 'Lanjutkan' : 'Pelajari'} kelas: ${course.title}`,
        href: `/dashboard/kelas/${course.slug}`,
        ctaLabel: enr ? 'Lanjut Belajar' : 'Mulai Belajar',
        helper: 'Selesaikan 1 materi atau kuis di kelas ini agar target otomatis selesai.',
        targetAction: 'learning',
      }
      break
    }
    case 'learning_browse':
      resolved = {
        source: 'learning',
        sourceId: null,
        title: 'Belajar 1 materi di Kelas Persiapan',
        href: '/dashboard/kelas',
        ctaLabel: 'Buka Kelas',
        helper: 'Selesaikan 1 materi atau kuis di kelas pilihanmu untuk selesai otomatis.',
        targetAction: 'learning',
      }
      break
    case 'tryout_exam': {
      if (!targetId) return { ok: false, reason: 'invalid_target' }
      const [exam] = await database
        .select({ id: tryoutExams.id, slug: tryoutExams.slug, title: tryoutExams.title, status: tryoutExams.status })
        .from(tryoutExams)
        .where(and(eq(tryoutExams.id, targetId), eq(tryoutExams.status, 'published')))
        .limit(1)
      if (!exam) return { ok: false, reason: 'invalid_target' }

      resolved = {
        source: 'tryout',
        sourceId: exam.id,
        title: `Kerjakan Tryout: ${exam.title}`,
        href: `/dashboard/tryout/${exam.slug}`,
        ctaLabel: 'Mulai Tryout',
        helper: 'Selesaikan simulasi tryout ini agar target otomatis selesai & streak bertambah.',
        targetAction: 'practice',
      }
      break
    }
    case 'tryout_practice':
      resolved = {
        source: 'tryout',
        sourceId: null,
        title: 'Kerjakan 1 simulasi Tryout SKD',
        href: '/dashboard/tryout',
        ctaLabel: 'Pilih Tryout',
        helper: 'Selesaikan 1 sesi tryout untuk mencatat progres harian.',
        targetAction: 'practice',
      }
      break
    case 'tryout_review': {
      const attemptRows = await database
        .select({
          id: tryoutAttempts.id,
          examSlug: tryoutExams.slug,
          examTitle: tryoutExams.title,
          isRanked: tryoutAttempts.isRanked,
          mode: tryoutExams.mode,
          simulationOpensAt: tryoutExams.simulationOpensAt,
          simulationClosesAt: tryoutExams.simulationClosesAt,
        })
        .from(tryoutAttempts)
        .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
        .where(and(
          eq(tryoutAttempts.userId, userId),
          eq(tryoutAttempts.status, 'completed'),
          ...(targetId ? [eq(tryoutAttempts.id, targetId)] : []),
        ))
        .orderBy(desc(tryoutAttempts.completedAt))
        .limit(1)

      const att = attemptRows[0]
      if (att && !isAttemptReviewLocked(
        { mode: att.mode, simulationOpensAt: att.simulationOpensAt, simulationClosesAt: att.simulationClosesAt },
        { isRanked: att.isRanked },
        now,
      )) {
        resolved = {
          source: 'tryout',
          sourceId: att.id,
          title: `Review pembahasan: ${att.examTitle}`,
          href: `/dashboard/tryout/${att.examSlug}?attempt=${att.id}#pembahasan`,
          ctaLabel: 'Buka Pembahasan',
          helper: 'Pelajari pembahasan lalu tekan "Tandai Selesai Review".',
          targetAction: 'review',
        }
      } else {
        resolved = {
          source: 'tryout',
          sourceId: null,
          title: 'Review pembahasan Tryout SKD terakhir',
          href: '/dashboard/tryout',
          ctaLabel: 'Lihat Tryout',
          helper: 'Buka pembahasan hasil tryoutmu lalu tandai selesai review.',
          targetAction: 'review',
        }
      }
      break
    }
    case 'analysis_new':
      resolved = {
        source: 'analysis',
        sourceId: null,
        title: 'Analisis CV baru dengan AI',
        href: '/dashboard/analisis-baru',
        ctaLabel: 'Analisis CV',
        helper: 'Unggah CV untuk cek skor ATS dan rekomendasi perbaikan.',
        targetAction: 'analysis',
      }
      break
    case 'analysis_import': {
      const [owned] = await database
        .select({
          id: analyses.id,
          targetRole: analyses.targetRole,
        })
        .from(analyses)
        .where(and(
          eq(analyses.userId, userId),
          eq(analyses.status, 'completed'),
          isNull(analyses.deletedAt),
          ...(targetId ? [eq(analyses.id, targetId)] : []),
        ))
        .orderBy(desc(analyses.createdAt))
        .limit(1)
      if (!owned) return { ok: false, reason: 'invalid_target' }

      resolved = {
        source: 'analysis',
        sourceId: owned.id,
        title: `Impor analisis ${owned.targetRole} ke CV Builder`,
        href: `/dashboard/buat-cv?analysisId=${owned.id}`,
        ctaLabel: 'Impor ke CV',
        helper: 'Otomatis selesai saat draft CV dari analisis ini dibuat/disimpan.',
        targetAction: 'import',
      }
      break
    }
    case 'resume_edit': {
      if (!targetId) return { ok: false, reason: 'invalid_target' }
      const [resume] = await database
        .select({ id: resumes.id, title: resumes.title })
        .from(resumes)
        .where(and(eq(resumes.id, targetId), eq(resumes.userId, userId), isNull(resumes.deletedAt)))
        .limit(1)
      if (!resume) return { ok: false, reason: 'invalid_target' }

      resolved = {
        source: 'resume',
        sourceId: resume.id,
        title: `Perbarui CV: ${resume.title}`,
        href: `/dashboard/buat-cv/${resume.id}`,
        ctaLabel: 'Edit CV',
        helper: 'Simpan pembaruan pada draft CV ini untuk menandai target selesai.',
        targetAction: 'resume',
      }
      break
    }
    case 'resume_new':
      resolved = {
        source: 'resume',
        sourceId: null,
        title: 'Buat draft CV baru di CV Builder',
        href: '/dashboard/buat-cv',
        ctaLabel: 'Buka CV Builder',
        helper: 'Buat dan simpan draft CV barumu agar target tercatat selesai.',
        targetAction: 'resume',
      }
      break
    case 'application_add':
      resolved = {
        source: 'application',
        sourceId: null,
        title: 'Catat 1 lamaran kerja baru di Tracker',
        href: '/dashboard/lamaran',
        ctaLabel: 'Buka Tracker',
        helper: 'Tambahkan atau perbarui status lamaranmu di Tracker.',
        targetAction: 'application',
      }
      break
    case 'application_browse':
      resolved = {
        source: 'application',
        sourceId: null,
        title: 'Cari lowongan & catat ke Tracker',
        href: '/dashboard/lowongan',
        ctaLabel: 'Cari Lowongan',
        helper: 'Eksplorasi lowongan lalu catat lamaranmu di Tracker.',
        targetAction: 'application',
      }
      break
  }

  const openSameSourceRows = await database
    .select({
      id: todos.id,
      sourceId: todos.sourceId,
      meta: todos.meta,
    })
    .from(todos)
    .where(and(
      eq(todos.userId, userId),
      eq(todos.kind, 'user_feature_target'),
      eq(todos.source, resolved.source),
      eq(todos.status, 'open'),
    ))

  const duplicateOpen = openSameSourceRows.find((row) => {
    const rowAction = (row.meta as Record<string, unknown> | null)?.targetAction
    return (row.sourceId ?? null) === (resolved.sourceId ?? null) && rowAction === resolved.targetAction
  })

  if (duplicateOpen) {
    return { ok: true, todoId: duplicateOpen.id, alreadyExists: true }
  }

  const dedupeKey = `user_target:${todayKey}:${input.action}:${resolved.sourceId ?? 'any'}`

  const existingRows = await database
    .select({ id: todos.id, status: todos.status })
    .from(todos)
    .where(and(eq(todos.userId, userId), eq(todos.dedupeKey, dedupeKey)))
    .limit(1)

  const pickedRows = await database
    .select({ meta: todos.meta })
    .from(todos)
    .where(and(eq(todos.userId, userId), ne(todos.kind, 'manual'), eq(todos.status, 'open')))

  let maxOrder = -1
  for (const r of pickedRows) {
    const m = r.meta as Record<string, unknown> | null
    if (m?.pickedOn === todayKey && typeof m.pickedOrder === 'number' && m.pickedOrder > maxOrder) {
      maxOrder = m.pickedOrder
    }
  }

  const meta: Record<string, unknown> = {
    userAdded: true,
    targetAction: resolved.targetAction,
    ctaLabel: resolved.ctaLabel,
    helper: resolved.helper,
    pickedOn: todayKey,
    pickedOrder: maxOrder + 1,
    pickedExtra: false,
  }

  // Gunakan dedupeKey unik per klik jika sebelumnya pernah stale/done hari yang sama agar user tetap bisa menjadwalkan ulang.
  const finalDedupeKey = existingRows[0]
    ? `${dedupeKey}:${now.getTime()}`
    : dedupeKey

  const [inserted] = await database
    .insert(todos)
    .values({
      userId,
      source: resolved.source,
      kind: 'user_feature_target',
      dedupeKey: finalDedupeKey,
      sourceId: resolved.sourceId,
      title: resolved.title.slice(0, 200),
      href: resolved.href,
      priority: input.priority ?? false,
      status: 'open',
      meta,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: todos.id })

  if (!inserted) return { ok: false, reason: 'invalid_target' }
  return { ok: true, todoId: inserted.id }
}

export async function addManualTodo(
  userId: string,
  title: string,
  options?: { dueAt?: string | null; priority?: boolean },
  client?: DbClient,
) {
  const database = await getDb(client)
  const [row] = await database
    .insert(todos)
    .values({
      userId,
      title,
      source: 'manual',
      kind: 'manual',
      status: 'open',
      dueAt: options?.dueAt ?? null,
      priority: options?.priority ?? false,
    })
    .returning({ id: todos.id })

  return row?.id ?? null
}

export async function updateTodo(
  userId: string,
  todoId: string,
  patch: { done?: boolean; title?: string; dueAt?: string | null; priority?: boolean },
  client?: DbClient,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'forbidden_smart_todo' }> {
  const database = await getDb(client)
  const [current] = await database
    .select({
      id: todos.id,
      kind: todos.kind,
      source: todos.source,
      status: todos.status,
      doneAt: todos.doneAt,
    })
    .from(todos)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .limit(1)

  if (!current) return { ok: false, reason: 'not_found' }

  const isManual = current.kind === 'manual' && current.source === 'manual'
  const isChecklistTodo = current.kind === 'analysis_checklist'
  if (!isManual && !isChecklistTodo && (patch.done !== undefined || patch.title !== undefined)) {
    return { ok: false, reason: 'forbidden_smart_todo' }
  }
  if (isChecklistTodo && patch.title !== undefined) {
    return { ok: false, reason: 'forbidden_smart_todo' }
  }

  const updates: Record<string, unknown> = { updatedAt: now }
  if (patch.done !== undefined) {
    updates.doneAt = patch.done ? now : null
    updates.status = patch.done ? 'done' : 'open'
  }
  if (patch.title !== undefined) updates.title = patch.title
  if (patch.dueAt !== undefined) updates.dueAt = patch.dueAt
  if (patch.priority !== undefined) updates.priority = patch.priority

  const updated = await database
    .update(todos)
    .set(updates)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .returning({ id: todos.id })

  if (updated.length === 0) return { ok: false, reason: 'not_found' }

  if (isChecklistTodo && patch.done !== undefined) {
    if (patch.done && current.status !== 'done') {
      await recordActivity(userId, 'analysis', now, database)
    }
    invalidateFocusSyncCache(userId)
  }

  return { ok: true }
}

export async function deleteTodo(
  userId: string,
  todoId: string,
  client?: DbClient,
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'forbidden_smart_todo' }> {
  const database = await getDb(client)
  const [current] = await database
    .select({ id: todos.id, kind: todos.kind, source: todos.source })
    .from(todos)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .limit(1)

  if (!current) return { ok: false, reason: 'not_found' }
  const isDeletable =
    (current.kind === 'manual' && current.source === 'manual') ||
    current.kind === 'user_feature_target'
  if (!isDeletable) {
    return { ok: false, reason: 'forbidden_smart_todo' }
  }

  const deleted = await database
    .delete(todos)
    .where(and(eq(todos.id, todoId), eq(todos.userId, userId)))
    .returning({ id: todos.id })

  return deleted.length > 0 ? { ok: true } : { ok: false, reason: 'not_found' }
}

export type AnalysisChecklistTodoState = {
  todoId: string
  status: TodoStatus
  priority: boolean
  userPinned: boolean
}

export async function getAnalysisChecklistTodos(
  userId: string,
  analysisId: string,
  client?: DbClient,
): Promise<{
  items: Record<string, AnalysisChecklistTodoState>
  isSyncedAny: boolean
}> {
  const database = await getDb(client)
  const rows = await database
    .select({
      id: todos.id,
      status: todos.status,
      priority: todos.priority,
      dedupeKey: todos.dedupeKey,
      meta: todos.meta,
    })
    .from(todos)
    .where(and(
      eq(todos.userId, userId),
      eq(todos.source, 'analysis'),
      eq(todos.kind, 'analysis_checklist'),
      eq(todos.sourceId, analysisId),
    ))

  const items: Record<string, AnalysisChecklistTodoState> = {}
  let isSyncedAny = false

  for (const row of rows) {
    const meta = (row.meta as Record<string, unknown> | null) ?? {}
    const fromMeta = typeof meta.itemKey === 'string' ? meta.itemKey : null
    const fromDedupe = row.dedupeKey?.startsWith(`analysis_checklist:${analysisId}:`)
      ? row.dedupeKey.slice(`analysis_checklist:${analysisId}:`.length)
      : null
    const itemKey = fromMeta ?? fromDedupe
    if (!itemKey) continue

    const status = row.status as TodoStatus
    if (status === 'open' || status === 'done') {
      isSyncedAny = true
    }

    items[itemKey] = {
      todoId: row.id,
      status,
      priority: row.priority,
      userPinned: Boolean(meta.userPinned),
    }
  }

  return { items, isSyncedAny }
}

export async function syncOrToggleAnalysisChecklistTodo(
  userId: string,
  input:
    | { analysisId: string; mode: 'sync_all'; pin?: boolean }
    | { analysisId: string; mode: 'toggle_item'; itemKey: string; done: boolean },
  client?: DbClient,
  now: Date = new Date(),
): Promise<
  | {
      ok: true
      items: Record<string, AnalysisChecklistTodoState>
      isSyncedAny: boolean
    }
  | { ok: false; reason: 'not_found' | 'not_v5' | 'item_not_found' }
> {
  const database = await getDb(client)
  const [analysisRow] = await database
    .select({
      id: analyses.id,
      status: analyses.status,
      result: analyses.result,
    })
    .from(analyses)
    .where(and(
      eq(analyses.id, input.analysisId),
      eq(analyses.userId, userId),
      isNull(analyses.deletedAt),
    ))
    .limit(1)

  if (!analysisRow || analysisRow.status !== 'completed' || !analysisRow.result) {
    return { ok: false, reason: 'not_found' }
  }
  const checklist = resolveChecklistForAnalysisResult(analysisRow.result)
  if (!checklist) {
    return { ok: false, reason: 'not_v5' }
  }

  const resolvedItems = checklist.items

  if (input.mode === 'sync_all') {
    const actionable = resolvedItems.filter((item) => !item.done).slice(0, 6)
    const pin = Boolean(input.pin)

    if (actionable.length > 0) {
      const dedupeKeys = actionable.map((item) => `analysis_checklist:${analysisRow.id}:${item.itemKey}`)
      const existingRows = await database
        .select({
          id: todos.id,
          dedupeKey: todos.dedupeKey,
          status: todos.status,
          meta: todos.meta,
        })
        .from(todos)
        .where(and(
          eq(todos.userId, userId),
          inArray(todos.dedupeKey, dedupeKeys),
        ))

      const existingByKey = new Map(
        existingRows
          .filter((r): r is typeof r & { dedupeKey: string } => Boolean(r.dedupeKey))
          .map((r) => [r.dedupeKey, r]),
      )

      const toInsert: Array<typeof todos.$inferInsert> = []
      const toReactivate: Array<{ id: string; meta: Record<string, unknown> }> = []

      for (const [idx, item] of actionable.entries()) {
        const dedupeKey = `analysis_checklist:${analysisRow.id}:${item.itemKey}`
        const existing = existingByKey.get(dedupeKey)
        const baseMeta: Record<string, unknown> = {
          analysisId: analysisRow.id,
          itemKey: item.itemKey,
          targetRole: checklist.targetRole,
          effortLabel: item.effortLabel,
          helper: item.helper,
          ctaLabel: 'Buka Bagian CV',
          priorityRank: 15 + idx,
          ...(pin ? { userPinned: true } : {}),
        }

        if (!existing) {
          toInsert.push({
            userId,
            source: 'analysis',
            kind: 'analysis_checklist',
            dedupeKey,
            sourceId: analysisRow.id,
            title: item.todoTitle.slice(0, 200),
            href: `/dashboard/analisis/${analysisRow.id}${item.targetAnchor || '#todolist-kesiapan-cv'}`,
            priority: item.priorityTier === 'P0' || item.priorityTier === 'P1',
            status: 'open',
            meta: baseMeta,
            createdAt: now,
            updatedAt: now,
          })
        } else if (existing.status === 'stale' || (pin && !((existing.meta as Record<string, unknown> | null)?.userPinned))) {
          toReactivate.push({
            id: existing.id,
            meta: {
              ...((existing.meta as Record<string, unknown> | null) ?? {}),
              ...baseMeta,
            },
          })
        }
      }

      if (toInsert.length > 0) {
        await database.insert(todos).values(toInsert).onConflictDoNothing()
      }

      for (const reactivate of toReactivate) {
        await database
          .update(todos)
          .set({
            status: 'open',
            doneAt: null,
            meta: reactivate.meta,
            updatedAt: now,
          })
          .where(and(eq(todos.id, reactivate.id), eq(todos.userId, userId)))
      }
    }

    invalidateFocusSyncCache(userId)
    const state = await getAnalysisChecklistTodos(userId, analysisRow.id, database)
    return { ok: true, ...state }
  }

  // mode: 'toggle_item'
  const targetItem = resolvedItems.find((item) => item.itemKey === input.itemKey)
  if (!targetItem) {
    return { ok: false, reason: 'item_not_found' }
  }

  const dedupeKey = `analysis_checklist:${analysisRow.id}:${targetItem.itemKey}`
  const [existing] = await database
    .select({
      id: todos.id,
      status: todos.status,
      meta: todos.meta,
    })
    .from(todos)
    .where(and(eq(todos.userId, userId), eq(todos.dedupeKey, dedupeKey)))
    .limit(1)

  if (!existing) {
    await database
      .insert(todos)
      .values({
        userId,
        source: 'analysis',
        kind: 'analysis_checklist',
        dedupeKey,
        sourceId: analysisRow.id,
        title: targetItem.todoTitle.slice(0, 200),
        href: `/dashboard/analisis/${analysisRow.id}${targetItem.targetAnchor || '#todolist-kesiapan-cv'}`,
        priority: targetItem.priorityTier === 'P0' || targetItem.priorityTier === 'P1',
        status: input.done ? 'done' : 'open',
        doneAt: input.done ? now : null,
        meta: {
          analysisId: analysisRow.id,
          itemKey: targetItem.itemKey,
          targetRole: checklist.targetRole,
          effortLabel: targetItem.effortLabel,
          helper: targetItem.helper,
          ctaLabel: 'Buka Bagian CV',
          userPinned: true,
        },
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()

    if (input.done) {
      await recordActivity(userId, 'analysis', now, database)
    }
  } else {
    const nextStatus: TodoStatus = input.done ? 'done' : 'open'
    await database
      .update(todos)
      .set({
        status: nextStatus,
        doneAt: input.done ? now : null,
        meta: {
          ...((existing.meta as Record<string, unknown> | null) ?? {}),
          userPinned: true,
        },
        updatedAt: now,
      })
      .where(and(eq(todos.id, existing.id), eq(todos.userId, userId)))

    if (input.done && existing.status !== 'done') {
      await recordActivity(userId, 'analysis', now, database)
    }
  }

  invalidateFocusSyncCache(userId)
  const state = await getAnalysisChecklistTodos(userId, analysisRow.id, database)
  return { ok: true, ...state }
}
