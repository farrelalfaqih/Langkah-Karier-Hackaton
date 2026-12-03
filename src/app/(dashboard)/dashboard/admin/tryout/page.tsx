import type { Metadata } from 'next'
import { desc } from 'drizzle-orm'

import { CareerBanner } from '@/components/ui/career-banner'
import { db } from '@/db'
import { tryoutExams } from '@/db/schema/tryouts'
import { TryoutAdminPanel, type AdminTryoutExam } from '@/features/admin/components/TryoutAdminPanel'
import { requireAdmin } from '@/features/auth/server'
import { listExamAttemptCounts, listRankedAttemptCounts, listTryoutQuestionBank } from '@/features/tryouts/admin.service'
import { getTryoutTotalDuration, parseStoredTryoutExam } from '@/features/tryouts/schema'
import { resolveSkdPackageType, SKD_DEFAULT_DURATION_MINUTES } from '@/features/tryouts/skd-admin'

export const metadata: Metadata = { title: 'Kelola Tryout — Langkah Karier', robots: { index: false, follow: false } }

export default async function TryoutAdminPage() {
  await requireAdmin()
  const [exams, questionBank] = await Promise.all([
    db.select().from(tryoutExams).orderBy(desc(tryoutExams.updatedAt)).limit(200),
    listTryoutQuestionBank(),
  ])
  const examIds = exams.map((exam) => exam.id)
  const [rankedCounts, attemptCounts] = await Promise.all([
    listRankedAttemptCounts(examIds),
    listExamAttemptCounts(examIds),
  ])
  const serialized: AdminTryoutExam[] = exams.flatMap((exam) => {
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
    if (!parsed.success) return []
    const isSkdExam = parsed.data.category === 'Persiapan CPNS' || parsed.data.scoringConfig?.profile === 'skd_cpns'
    const durationMinutes = isSkdExam
      ? resolveSkdPackageType(parsed.data.scoringConfig, parsed.data.content).packageType === 'full'
        ? SKD_DEFAULT_DURATION_MINUTES
        : exam.durationMinutes
      : getTryoutTotalDuration(parsed.data.content)
    return {
      id: exam.id, slug: exam.slug, title: exam.title, description: exam.description,
      category: parsed.data.category,
      instructions: exam.instructions, accessType: parsed.data.accessType, creditPrice: parsed.data.creditPrice,
      discountCreditPrice: parsed.data.discountCreditPrice, discountStartsAt: parsed.data.discountStartsAt, discountEndsAt: parsed.data.discountEndsAt,
      mode: parsed.data.mode, simulationOpensAt: parsed.data.simulationOpensAt, simulationClosesAt: parsed.data.simulationClosesAt,
      rankedAttemptCount: rankedCounts.get(exam.id) ?? 0,
      attemptCount: attemptCounts.get(exam.id) ?? 0,
      durationMinutes, passingScore: exam.passingScore,
      scoringConfig: parsed.data.scoringConfig,
      attemptLimit: exam.attemptLimit,
      shuffleQuestions: exam.shuffleQuestions, content: parsed.data.content, status: parsed.data.status,
      publishedAt: exam.publishedAt?.toISOString() ?? null, updatedAt: exam.updatedAt.toISOString(),
    }
  })
  return <div className="mx-auto min-w-0 max-w-[1500px] space-y-6"><CareerBanner kind="admin" title="Tryout & Psikotes" description="Buat latihan PNS, psikotes kerja, atau tes kemampuan lain. Atur section, soal, jawaban, pembahasan, durasi, dan publikasi." /><TryoutAdminPanel initialExams={serialized} initialQuestionBank={questionBank} /></div>
}
