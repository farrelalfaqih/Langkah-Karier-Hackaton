import Link from 'next/link'
import { notFound } from 'next/navigation'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { ArrowLeftIcon, ChevronRightIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { GraduationCapIcon } from '@/components/ui/theme-icons'
import { BriefcaseBusinessIcon, FileTextIcon } from '@/components/ui/illustrated-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { requireUser } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { analysisCreditUsages } from '@/db/schema/wallet'
import type { AnalysisResult, AnalysisRow } from '@/features/analysis/types/analysis.types'
import { WorkflowStatusPanel } from '@/features/analysis/components/workflow/WorkflowStatusPanel'
import { AnalysisReport } from '@/features/analysis/components/report/AnalysisReport'
import { recoverStaleAnalysesForUser } from '@/features/analysis/services/stale-analysis.service'

function mapAnalysisRow(row: typeof analyses.$inferSelect): AnalysisRow {
  return {
    id: row.id,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    user_id: row.userId,
    candidate_name: row.candidateName,
    target_role: row.targetRole,
    career_level: row.careerLevel as AnalysisRow['career_level'],
    job_description: row.jobDescription,
    cv_filename: row.cvFilename,
    cv_storage_path: row.cvStoragePath,
    status: row.status as AnalysisRow['status'],
    pipeline_state: row.pipelineState,
    result: row.result as AnalysisResult | null,
    error_message: row.errorMessage,
    access_method: row.accessMethod as AnalysisRow['access_method'],
    ip_address: row.ipAddress,
    rubric_version: row.rubricVersion ?? null,
    share_platform: row.sharePlatform,
    share_url: row.shareUrl,
    share_proof_path: row.shareProofPath,
    share_status: row.shareStatus as AnalysisRow['share_status'],
    share_submitted_at:
      row.shareSubmittedAt?.toISOString() ?? null,
    share_reviewed_at:
      row.shareReviewedAt?.toISOString() ?? null,
    share_reviewed_by: row.shareReviewedBy,
    share_rejection_reason: row.shareRejectionReason,
    share_approved_at:
      row.shareApprovedAt?.toISOString() ?? null,
  }
}

const careerLevelLabels: Record<AnalysisRow['career_level'], string> = {
  internship: 'Magang',
  fresh_graduate: 'Fresh Graduate',
  junior: 'Junior',
  mid_level: 'Mid-Level',
  senior: 'Senior',
}

export default async function AnalysisWorkflowPage({
  params,
}: {
  params: Promise<{ analysisId: string }>
}) {
  const user = await requireUser('/dashboard')
  const { analysisId } = await params

  await recoverStaleAnalysesForUser(user.id, {
    analysisId,
  })

  const [analysisData] = await db
    .select()
    .from(analyses)
    .where(
      and(
        eq(analyses.id, analysisId),
        eq(analyses.userId, user.id),
        isNull(analyses.deletedAt),
      ),
    )
    .limit(1)

  if (!analysisData) {
    notFound()
  }

  const analysis = mapAnalysisRow(analysisData)

  if (analysis.access_method === 'credit') {
    const [latestCreditUsage] = await db
      .select({
        status: analysisCreditUsages.status,
        quantity: analysisCreditUsages.quantity,
      })
      .from(analysisCreditUsages)
      .where(eq(analysisCreditUsages.analysisId, analysis.id))
      .orderBy(desc(analysisCreditUsages.createdAt))
      .limit(1)

    analysis.credit_usage_status = (latestCreditUsage?.status as AnalysisRow['credit_usage_status']) ?? null
    analysis.credit_quantity = latestCreditUsage?.quantity ?? null
  }

  if (analysis.status === 'completed' && analysis.result) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 print:hidden">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 hover:text-brand-700"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Kembali ke dashboard
          </Link>
        </div>

        <AnalysisReport
          row={analysis}
          result={analysis.result}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1540px]">
      {analysis.status === 'failed' ? (
        <header className="mb-3 flex items-center gap-2 text-xs font-semibold text-[color:var(--hx-60728f)]">
          <Link href="/dashboard/riwayat" className="transition hover:text-brand-700">Analisis CV</Link>
          <ChevronRightIcon className="h-3.5 w-3.5 text-[color:var(--hx-98a6b9)]" />
          <span className="text-[color:var(--hx-091b4a)]">Hasil Analisis</span>
        </header>
      ) : (
        <>
      <DashboardHero
        eyebrowIcon={<FileTextIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Analisis CV Langkah Karier"
        title="Proses Analisis CV"
        description="Karsa.AI sedang memproses CV kamu. Halaman akan diperbarui otomatis saat laporan tersedia."
        illustration={{
          src: '/images/illustrations/dashboard-cv-promo-soft.webp',
          alt: 'Ilustrasi dokumen CV yang sedang dianalisis',
          width: 330,
          height: 260,
        }}
      />

      <section className="relative z-10 mt-4 grid gap-3 rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-4 shadow-[0_10px_30px_rgba(31,74,125,.04)] md:grid-cols-3 md:p-5">
        <div className="flex min-w-0 items-center gap-3 md:border-r md:border-[color:var(--hx-e5ebf4)] md:pr-4">
          <span className="icon-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><FileTextIcon className="icon-art h-6 w-6" /></span>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[color:var(--hx-091b4a)]">{analysis.cv_filename || 'CV untuk dianalisis'}</p>
            <p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">Diunggah {new Date(analysis.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3 md:border-r md:border-[color:var(--hx-e5ebf4)] md:px-4">
          <span className="icon-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><BriefcaseBusinessIcon className="icon-art h-6 w-6" /></span>
          <div className="min-w-0"><p className="text-xs text-[color:var(--hx-607ca7)]">Posisi yang Dilamar</p><p className="mt-1 truncate text-sm font-bold text-[color:var(--hx-091b4a)]">{analysis.target_role}</p></div>
        </div>
        <div className="flex min-w-0 items-center gap-3 md:pl-4">
          <span className="icon-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><GraduationCapIcon className="icon-art h-6 w-6" /></span>
          <div><p className="text-xs text-[color:var(--hx-607ca7)]">Level Karier</p><p className="mt-1 text-sm font-bold text-[color:var(--hx-091b4a)]">{careerLevelLabels[analysis.career_level]}</p></div>
        </div>
      </section>
        </>
      )}

      <div className={analysis.status === 'failed' ? '' : 'mt-4'}>
        <WorkflowStatusPanel analysis={analysis} />
      </div>
    </div>
  )
}
