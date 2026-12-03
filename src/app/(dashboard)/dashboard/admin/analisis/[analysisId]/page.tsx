import Link from 'next/link'
import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { ArrowLeftIcon, ExternalLinkIcon, ImageIcon } from 'lucide-react'
import { FileTextIcon, MailIcon, ShieldCheckIcon, UserRoundIcon } from '@/components/ui/illustrated-icons'

import { requireAdmin } from '@/features/auth/server'
import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { analyses } from '@/db/schema/analyses'
import { formatWibDateTime } from '@/features/analysis/lib/cv-storage'
import type {
  AnalysisResult,
  AnalysisRow,
} from '@/features/analysis/types/analysis.types'
import { AnalysisReport } from '@/features/analysis/components/report/AnalysisReport'
import { AdminAnalysisActions } from '@/features/admin/components/AdminAnalysisActions'
import { AdminShareActions } from '@/features/admin/components/AdminShareActions'

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('id-ID')
}

function mapAnalysisRow(
  row: typeof analyses.$inferSelect,
): AnalysisRow {
  return {
    id: row.id,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    user_id: row.userId,
    candidate_name: row.candidateName,
    target_role: row.targetRole,
    career_level:
      row.careerLevel as AnalysisRow['career_level'],
    job_description: row.jobDescription,
    cv_filename: row.cvFilename,
    cv_storage_path: row.cvStoragePath,
    cv_file_purged_at:
      row.cvFilePurgedAt?.toISOString() ?? null,
    status: row.status as AnalysisRow['status'],
    result: row.result as AnalysisResult | null,
    error_message: row.errorMessage,
    access_method:
      row.accessMethod as AnalysisRow['access_method'],
    ip_address: row.ipAddress,
    share_platform: row.sharePlatform,
    share_url: row.shareUrl,
    share_proof_path: row.shareProofPath,
    share_status:
      row.shareStatus as AnalysisRow['share_status'],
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

export default async function AdminAnalysisDetailPage({
  params,
}: {
  params: Promise<{ analysisId: string }>
}) {
  await requireAdmin()

  const { analysisId } = await params

  const [analysisData] = await db
    .select()
    .from(analyses)
    .where(eq(analyses.id, analysisId))
    .limit(1)

  if (!analysisData) {
    notFound()
  }

  const [userData] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, analysisData.userId))
    .limit(1)

  const analysis = mapAnalysisRow(analysisData)
  const email =
    userData?.email ||
    'Email tidak tersedia'

  const fullName =
    userData?.fullName ||
    analysis.candidate_name ||
    'Nama belum tersedia'

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/dashboard/admin"
        className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-500 hover:text-brand-700"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Kembali ke monitoring
      </Link>

      <div className="mt-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-brand-600">
            <ShieldCheckIcon className="h-4 w-4" />
            Detail Admin
          </div>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
            {analysis.target_role}
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            ID Analisis:{' '}
            <span className="font-mono text-xs">
              {analysis.id}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {analysis.cv_storage_path ? (
            <a
              href={`/api/admin/files/cv/${analysis.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              <FileTextIcon className="h-4 w-4" />
              Lihat CV
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          ) : analysis.cv_file_purged_at ? (
            <button
              type="button"
              disabled
              title={`File CV sudah dihapus sesuai kebijakan retensi pada ${formatWibDateTime(new Date(analysis.cv_file_purged_at))}.`}
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm font-semibold text-neutral-400"
            >
              <FileTextIcon className="h-4 w-4" />
              File CV Dihapus ({formatWibDateTime(new Date(analysis.cv_file_purged_at))})
            </button>
          ) : null}

          {analysis.share_proof_path && (
            <a
              href={`/api/admin/files/share/${analysis.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              <ImageIcon className="h-4 w-4" />
              Lihat Bukti Share
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 lg:col-span-2">
          <h2 className="text-base font-bold text-neutral-950">
            Data Pengguna
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
                <UserRoundIcon className="h-3.5 w-3.5" />
                Nama
              </p>
              <p className="mt-2 font-semibold text-neutral-900">
                {fullName}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
                <MailIcon className="h-3.5 w-3.5" />
                Email
              </p>
              <p className="mt-2 break-all font-semibold text-neutral-900">
                {email}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                User ID
              </p>
              <p className="mt-2 break-all font-mono text-xs text-neutral-700">
                {analysis.user_id}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Akun Dibuat
              </p>
              <p className="mt-2 font-semibold text-neutral-900">
                {formatDate(
                  userData?.createdAt?.toISOString(),
                )}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-base font-bold text-neutral-950">
            Status Operasional
          </h2>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Metode Akses</dt>
              <dd className="font-semibold text-neutral-900">
                {analysis.access_method === 'credit'
                  ? 'Kredit'
                  : analysis.access_method === 'share'
                    ? 'Bonus Share'
                    : 'Alur lama'}
              </dd>
            </div>

            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Analisis</dt>
              <dd className="font-semibold text-neutral-900">
                {analysis.status}
              </dd>
            </div>

            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Share</dt>
              <dd className="font-semibold text-neutral-900">
                {analysis.access_method === 'share'
                  ? analysis.share_status || '—'
                  : 'Tidak diperlukan'}
              </dd>
            </div>

            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Dibuat</dt>
              <dd className="text-right font-medium text-neutral-700">
                {formatDate(analysis.created_at)}
              </dd>
            </div>

            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Update</dt>
              <dd className="text-right font-medium text-neutral-700">
                {formatDate(analysis.updated_at)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {analysis.access_method === 'share' &&
        analysis.status === 'awaiting_share' &&
        analysis.share_status === 'pending_review' && (
          <div className="mt-5">
            <AdminShareActions analysisId={analysis.id} />
          </div>
        )}

      {analysis.access_method === 'share' &&
        analysis.share_status === 'approved' &&
        (analysis.status === 'failed' ||
          analysis.status === 'queued' ||
          analysis.status === 'processing') && (
          <div className="mt-5">
            <AdminAnalysisActions
              analysisId={analysis.id}
              status={analysis.status}
              updatedAt={
                analysis.updated_at ||
                analysis.created_at
              }
            />
          </div>
        )}

      <section className="mt-5 rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="text-base font-bold text-neutral-950">
          Detail Permintaan
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              File CV
            </p>
            <p className="mt-1 text-sm font-semibold text-neutral-800">
              {analysis.cv_filename || '—'}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Level Karier
            </p>
            <p className="mt-1 text-sm font-semibold text-neutral-800">
              {analysis.career_level}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Target Posisi
            </p>
            <p className="mt-1 text-sm font-semibold text-neutral-800">
              {analysis.target_role}
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              IP Pengajuan
            </p>
            <p className="mt-1 break-all font-mono text-xs text-neutral-700">
              {analysis.ip_address || '—'}
            </p>
          </div>
        </div>

        {analysis.access_method === 'share' && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Platform
              </p>
              <p className="mt-1 text-sm font-semibold text-neutral-800">
                {analysis.share_platform || 'Instagram'}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                Bukti Dikirim
              </p>
              <p className="mt-1 text-sm font-semibold text-neutral-800">
                {formatDate(analysis.share_submitted_at)}
              </p>
            </div>
          </div>
        )}

        {analysis.job_description && (
          <div className="mt-4 rounded-xl bg-neutral-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Deskripsi Pekerjaan
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700">
              {analysis.job_description}
            </p>
          </div>
        )}

        {analysis.error_message && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-red-500">
              Error Terakhir
            </p>
            <p className="mt-2 text-sm leading-6 text-red-700">
              {analysis.error_message}
            </p>
          </div>
        )}
      </section>

      {analysis.status === 'completed' && analysis.result && (
        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-neutral-950">
              Hasil Analisis User
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Admin dapat meninjau laporan yang sama dengan yang diterima
              pengguna.
            </p>
          </div>

          <AnalysisReport
            row={analysis}
            result={analysis.result}
            canDownload={false}
            interactiveTodos={false}
          />
        </section>
      )}
    </div>
  )
}
