import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { DashboardOverview, type DashboardAnalysisStatus } from '@/components/dashboard/DashboardOverview'
import {
  coursePercent,
  formatApplicationStageLabel,
  resolvePrimaryAction,
  sortRecentActivities,
  summarizeApplicationPipeline,
  summarizeApplications,
  summarizeInterviewApplications,
  summarizeScoreTrend,
  wibTimeOfDay,
  type UserActivityItem,
} from '@/components/dashboard/dashboard-summary'
import { db } from '@/db'
import { analyses as analysesTable } from '@/db/schema/analyses'
import { learningCourses, learningCourseVersions, learningEnrollments } from '@/db/schema/learning'
import { resumes } from '@/db/schema/resumes'
import { tryoutAttempts, tryoutExams } from '@/db/schema/tryouts'
import type { AnalysisResult } from '@/features/analysis/types/analysis.types'
import { getAnalysisScore } from '@/features/analysis/utils/analysis.mapper'
import { requireSessionUser } from '@/features/auth/server'
import { listJobApplications } from '@/features/job-applications/services/job-application.service'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'
import { getFocusDashboardOverview } from '@/features/todos/services/todo.service'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

const statuses: Record<string, { label: string; tone: DashboardAnalysisStatus }> = {
  awaiting_share: { label: 'Menunggu share', tone: 'pending' },
  awaiting_payment: { label: 'Menunggu pembayaran', tone: 'pending' },
  waiting_verification: { label: 'Menunggu verifikasi', tone: 'pending' },
  queued: { label: 'Dalam antrean', tone: 'processing' },
  processing: { label: 'Diproses', tone: 'processing' },
  completed: { label: 'Selesai', tone: 'completed' },
  failed: { label: 'Gagal', tone: 'failed' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
}

const ACTIVE_ANALYSIS_STATUSES = ['awaiting_share', 'queued', 'processing']

function formatWibDateTime(value: Date) {
  return new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
}

async function safeDashboardQuery<T>(
  label: string,
  query: Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await query
  } catch (error) {
    console.error(
      `DASHBOARD_QUERY_FAILED:${label}`,
      error instanceof Error ? error.message : error,
    )
    return fallback
  }
}

export default async function DashboardPage() {
  const user = await requireSessionUser('/dashboard')
  const notDeleted = and(eq(analysesTable.userId, user.id), isNull(analysesTable.deletedAt))

  const [recentRows, completedRows, activeRows, credits, aiPass, focusOverview, applications, resumeCounts, recentResumeRows, tryoutRows, courseRows] = await Promise.all([
    // 3 analisis terakhir tanpa memuat laporan dan teks CV.
    db.select({
      id: analysesTable.id,
      status: analysesTable.status,
      cvFilename: analysesTable.cvFilename,
      targetRole: analysesTable.targetRole,
      createdAt: analysesTable.createdAt,
    }).from(analysesTable).where(notDeleted).orderBy(desc(analysesTable.createdAt)).limit(3),
    // Laporan hanya untuk 5 analisis selesai terakhir (skor & tren).
    safeDashboardQuery(
      'completed-analyses',
      db.select({
        id: analysesTable.id,
        result: analysesTable.result,
        cvFilename: analysesTable.cvFilename,
        targetRole: analysesTable.targetRole,
        createdAt: analysesTable.createdAt,
      })
        .from(analysesTable)
        .where(and(notDeleted, eq(analysesTable.status, 'completed')))
        .orderBy(desc(analysesTable.createdAt))
        .limit(5),
      [],
    ),
    safeDashboardQuery(
      'active-analyses',
      db.select({ id: analysesTable.id })
        .from(analysesTable)
        .where(and(notDeleted, or(
          inArray(analysesTable.status, ACTIVE_ANALYSIS_STATUSES),
          and(eq(analysesTable.status, 'failed'), eq(analysesTable.accessMethod, 'credit')),
        )))
        .orderBy(desc(analysesTable.createdAt))
        .limit(1),
      [],
    ),
    safeDashboardQuery('credits', getCreditSummary(user.id), null),
    safeDashboardQuery('ai-pass', getResumeAiPassSummary(user.id), null),
    safeDashboardQuery('focus-overview', getFocusDashboardOverview(user.id), null),
    safeDashboardQuery('applications', listJobApplications(user.id), null),
    safeDashboardQuery(
      'resume-count',
      db.select({ count: sql<number>`count(*)::int` }).from(resumes).where(and(eq(resumes.userId, user.id), isNull(resumes.deletedAt))),
      null,
    ),
    safeDashboardQuery(
      'recent-resumes',
      db.select({
        id: resumes.id,
        title: resumes.title,
        updatedAt: resumes.updatedAt,
      })
        .from(resumes)
        .where(and(eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
        .orderBy(desc(resumes.updatedAt))
        .limit(3),
      [],
    ),
    safeDashboardQuery(
      'tryouts',
      db
        .select({
          attemptId: tryoutAttempts.id,
          status: tryoutAttempts.status,
          examTitle: tryoutExams.title,
          examSlug: tryoutExams.slug,
          score: sql<number | null>`(${tryoutAttempts.result}->>'score')::int`,
          points: sql<number | null>`(${tryoutAttempts.result}->>'points')::int`,
          maxPoints: sql<number | null>`(${tryoutAttempts.result}->>'maxPoints')::int`,
          passed: sql<boolean | null>`(${tryoutAttempts.result}->>'passed')::boolean`,
          updatedAt: tryoutAttempts.updatedAt,
        })
        .from(tryoutAttempts)
        .innerJoin(tryoutExams, eq(tryoutAttempts.examId, tryoutExams.id))
        .where(and(eq(tryoutAttempts.userId, user.id), eq(tryoutExams.status, 'published')))
        .orderBy(desc(tryoutAttempts.updatedAt))
        .limit(3),
      null,
    ),
    // Kelas aktif terakhir dibuka + jumlah materi selesai / total materi.
    safeDashboardQuery(
      'courses',
      db
        .select({
          title: learningCourses.title,
          slug: learningCourses.slug,
          lastOpenedAt: learningEnrollments.lastOpenedAt,
          totalLessons: sql<number>`(
            select coalesce(sum(jsonb_array_length(coalesce(m->'lessons', '[]'::jsonb))), 0)::int
            from jsonb_array_elements(coalesce(${learningCourseVersions.content}->'modules', '[]'::jsonb)) as m
          )`,
          doneLessons: sql<number>`(
            select count(*)::int from learning_lesson_progress p where p.enrollment_id = ${learningEnrollments.id}
          )`,
        })
        .from(learningEnrollments)
        .innerJoin(learningCourses, eq(learningCourses.id, learningEnrollments.courseId))
        .innerJoin(learningCourseVersions, eq(learningCourseVersions.id, learningEnrollments.courseVersionId))
        .where(and(
          eq(learningEnrollments.userId, user.id),
          eq(learningEnrollments.status, 'active'),
          eq(learningCourses.status, 'published'),
        ))
        .orderBy(desc(learningEnrollments.lastOpenedAt))
        .limit(1),
      null,
    ),
  ])

  const scoreById = new Map(completedRows.map(row => [row.id, getAnalysisScore(row.result as AnalysisResult | null)]))
  const scoreTrend = summarizeScoreTrend(completedRows.map(row => scoreById.get(row.id)).filter((score): score is number => typeof score === 'number'))
  const latestCompleted = completedRows[0] ?? null
  const activeAnalysisId = activeRows[0]?.id ?? null

  const latestTryoutRow = tryoutRows?.[0] ?? null
  const latestTryout = latestTryoutRow ? {
    attemptId: latestTryoutRow.attemptId,
    examSlug: latestTryoutRow.examSlug,
    examTitle: latestTryoutRow.examTitle,
    status: latestTryoutRow.status === 'in_progress' ? 'in_progress' as const : 'completed' as const,
    score: latestTryoutRow.score,
    points: latestTryoutRow.points,
    maxPoints: latestTryoutRow.maxPoints,
    passed: latestTryoutRow.passed,
  } : null
  const tryoutHref = latestTryout ? `/dashboard/tryout/${latestTryout.examSlug}?attempt=${latestTryout.attemptId}` : null

  const courseRow = courseRows?.[0] ?? null
  const course = courseRow ? {
    title: courseRow.title,
    href: `/dashboard/kelas/${courseRow.slug}`,
    percent: coursePercent(Number(courseRow.doneLessons), Number(courseRow.totalLessons)),
    doneLessons: Number(courseRow.doneLessons),
    totalLessons: Number(courseRow.totalLessons),
  } : null

  const primaryAction = resolvePrimaryAction({
    activeAnalysisId,
    tryoutInProgress: latestTryout?.status === 'in_progress' && tryoutHref ? { examTitle: latestTryout.examTitle, href: tryoutHref } : null,
    latestAnalysis: latestCompleted ? { id: latestCompleted.id, score: scoreById.get(latestCompleted.id) ?? null } : null,
    course,
  })

  const activityItems: UserActivityItem[] = [
    ...recentRows.map((item) => {
      const status = statuses[item.status] ?? { label: 'Memproses', tone: 'neutral' as const }
      const score = item.status === 'completed' ? scoreById.get(item.id) ?? null : null
      return {
        id: `analysis-${item.id}`,
        kind: 'analysis' as const,
        title: item.cvFilename || item.targetRole,
        subtitle: item.targetRole ? `Analisis CV AI · ${item.targetRole}` : 'Analisis CV AI',
        badge: score !== null ? `Skor ${score}/100` : (item.status === 'completed' ? 'Siap dibaca' : status.label),
        href: `/dashboard/analisis/${item.id}`,
        ctaLabel: 'Laporan',
        timestampMs: new Date(item.createdAt).getTime(),
        dateLabel: `${formatWibDateTime(item.createdAt)} WIB`,
      }
    }),
    ...recentResumeRows.map((item) => ({
      id: `resume-${item.id}`,
      kind: 'resume' as const,
      title: item.title || 'CV Tanpa Judul',
      subtitle: 'CV Builder · Draf CV tersimpan',
      badge: 'Tersimpan',
      href: `/dashboard/buat-cv/${item.id}`,
      ctaLabel: 'Edit CV',
      timestampMs: new Date(item.updatedAt).getTime(),
      dateLabel: `${formatWibDateTime(item.updatedAt)} WIB`,
    })),
    ...(tryoutRows ?? []).map((item) => ({
      id: `tryout-${item.attemptId}`,
      kind: 'tryout' as const,
      title: item.examTitle,
      subtitle: item.status === 'in_progress' ? 'Tryout & Psikotes · Sedang dikerjakan' : 'Tryout & Psikotes · Selesai dikerjakan',
      badge: item.status === 'in_progress'
        ? 'Berlangsung'
        : item.score !== null
          ? `Skor ${item.score}/100`
          : item.points !== null && item.maxPoints !== null
            ? `${item.points}/${item.maxPoints}`
            : 'Selesai',
      href: `/dashboard/tryout/${item.examSlug}?attempt=${item.attemptId}`,
      ctaLabel: item.status === 'in_progress' ? 'Lanjutkan' : 'Pembahasan',
      timestampMs: new Date(item.updatedAt).getTime(),
      dateLabel: `${formatWibDateTime(item.updatedAt)} WIB`,
    })),
    ...(applications ?? []).slice(0, 3).map((item) => ({
      id: `application-${item.id}`,
      kind: 'application' as const,
      title: `${item.roleTitle} · ${item.companyName}`,
      subtitle: 'Tracker Lamaran · Pembaruan status lamaran',
      badge: formatApplicationStageLabel(item.stage, item.outcome),
      href: '/dashboard/lamaran',
      ctaLabel: 'Lihat',
      timestampMs: new Date(item.updatedAt).getTime(),
      dateLabel: `${formatWibDateTime(item.updatedAt)} WIB`,
    })),
    ...(course && courseRow?.lastOpenedAt ? [{
      id: `course-${courseRow.slug}`,
      kind: 'course' as const,
      title: course.title,
      subtitle: `Kelas Online · ${course.doneLessons}/${course.totalLessons} materi selesai`,
      badge: `${course.percent}%`,
      href: course.href,
      ctaLabel: 'Lanjut belajar',
      timestampMs: new Date(courseRow.lastOpenedAt).getTime(),
      dateLabel: `${formatWibDateTime(courseRow.lastOpenedAt)} WIB`,
    }] : []),
  ]
  const recentActivities = sortRecentActivities(activityItems, 3)

  return <DashboardOverview
    displayName={user.fullName?.trim() || user.email?.split('@')[0] || 'Kamu'}
    timeOfDay={wibTimeOfDay()}
    credits={credits?.totalCredits ?? null}
    goPass={{
      active: Boolean(aiPass?.hasPackage && aiPass.validUntil),
      validUntil: aiPass?.hasPackage ? aiPass.validUntil : null,
    }}
    focusOverview={focusOverview}
    primaryAction={primaryAction}
    scoreTrend={scoreTrend}
    {...summarizeApplications(applications)}
    interviewApplications={summarizeInterviewApplications(applications)}
    applicationPipeline={summarizeApplicationPipeline(applications)}
    latestTryout={latestTryout}
    course={course}
    resumeCount={resumeCounts?.[0]?.count ?? null}
    startHref={activeAnalysisId ? `/dashboard/analisis/${activeAnalysisId}` : '/dashboard/riwayat'}
    resumeAnalysis={Boolean(activeAnalysisId)}
    featuredAnalysis={latestCompleted ? {
      id: latestCompleted.id,
      title: latestCompleted.cvFilename || latestCompleted.targetRole,
      date: formatWibDateTime(latestCompleted.createdAt),
      score: scoreById.get(latestCompleted.id) ?? null,
    } : null}
    recentActivities={recentActivities}
    analyses={recentRows.map(item => {
      const status = statuses[item.status] ?? { label: 'Memproses', tone: 'neutral' as const }
      return {
        id: item.id,
        title: item.cvFilename || item.targetRole,
        date: formatWibDateTime(item.createdAt),
        score: item.status === 'completed' ? scoreById.get(item.id) ?? null : null,
        status: status.label,
        statusTone: status.tone,
      }
    })}
  />
}
