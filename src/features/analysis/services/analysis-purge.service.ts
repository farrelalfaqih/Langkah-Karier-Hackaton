import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { removeFileSafe } from '@/lib/file-cleanup'
import { ANALYSIS_ANONYMIZED_FIELDS } from '../lib/analysis-anonymize'
import {
  getAnalysisFailedRetentionCutoff,
  getAnalysisRetentionCutoff,
} from '../lib/analysis-retention'

/**
 * Klien database disuntikkan (type-only import, tidak dievaluasi saat test).
 */
export type AnalysisPurgeClient = typeof appDb

/**
 * RETENSI ANALISIS — ANONIMISASI-IN-PLACE (bukan hard delete).
 *
 * Catatan desain yang DISENGJA (lihat juga catatan rilis):
 *
 * 1. deleted_at = now() untuk setiap baris yang dianonimkan. Halaman riwayat
 *    mengecualikan baris dengan deleted_at, jadi analisis yang melewati masa
 *    retensi BERHENTI tampil di riwayat user. Fitur turunan (prioritas
 *    otomatis todos, "Ambil dari Analisis CV") juga tidak lagi tersedia untuk
 *    analisis lama. Baris-shell tetap ada agar FK restrict dari
 *    analysis_credit_usages (ledger) tidak rusak.
 *
 * 2. updated_at dipakai sebagai PROXY waktu selesai (kolom completed_at tidak
 *    ada). RISIKO: backfill/migrasi masa depan yang menulis ke baris lama akan
 *    meng-update updated_at dan secara tidak sengaja "memperpanjang" retensi
 *    baris tersebut. Bila membuat backfill, pertimbangkan menyimpan
 *    completed_at eksplisit atau menjaga updated_at tidak berubah.
 *
 * 3. Error unlink tidak pernah menggagalkan purge (lihat src/lib/file-cleanup.ts).
 */

/**
 * Guard idempotensi: baris tanpa data apa pun bukan kandidat.
 * shareStatus SENGJAHA tidak masuk daftar ini — nilai 'not_required' adalah
 * marker baris yang sudah dianonimkan/dihapus user, bukan data yang purge-able.
 */
const stillHasData = or(
  isNotNull(analyses.result),
  isNotNull(analyses.pipelineState),
  isNotNull(analyses.cvStoragePath),
  isNotNull(analyses.cvText),
  isNotNull(analyses.ipAddress),
  isNotNull(analyses.candidateName),
  isNotNull(analyses.jobDescription),
  isNotNull(analyses.cvFilename),
  isNotNull(analyses.errorMessage),
  isNotNull(analyses.sharePlatform),
  isNotNull(analyses.shareUrl),
  isNotNull(analyses.shareProofPath),
  isNotNull(analyses.shareSubmittedAt),
  isNotNull(analyses.shareReviewedAt),
  isNotNull(analyses.shareReviewedBy),
  isNotNull(analyses.shareRejectionReason),
  isNotNull(analyses.shareApprovedAt),
)

export interface AnalysisPurgeCounts {
  candidates: number
  anonymized: number
  skipped?: true
}

export interface AnalysisPurgeFiles {
  collected: number
  removed: number
  missing: number
  errors: number
}

export interface AnalysisPurgeResult {
  completed: AnalysisPurgeCounts
  failed: AnalysisPurgeCounts
  files: AnalysisPurgeFiles
}

export interface AnalysisPurgeCandidateCounts {
  completed: number
  failed: number
  completedSkipped?: true
}

export interface AnalysisPurgeOptions {
  retentionDays?: number | null
}

export async function countAnalysesPastRetention(
  now: Date,
  client: AnalysisPurgeClient,
  options?: AnalysisPurgeOptions,
): Promise<AnalysisPurgeCandidateCounts> {
  const completedCutoff = options && 'retentionDays' in options
    ? getAnalysisRetentionCutoff(now, options.retentionDays ?? null)
    : getAnalysisRetentionCutoff(now)
  const failedCutoff = getAnalysisFailedRetentionCutoff(now)

  const [failed] = await client
    .select({ total: sql<number>`count(*)::int` })
    .from(analyses)
    .where(
      and(
        eq(analyses.status, 'failed'),
        isNull(analyses.deletedAt),
        lt(analyses.updatedAt, failedCutoff),
        stillHasData,
      ),
    )

  if (completedCutoff === null) {
    return {
      completed: 0,
      failed: failed?.total ?? 0,
      completedSkipped: true,
    }
  }

  const [completed] = await client
    .select({ total: sql<number>`count(*)::int` })
    .from(analyses)
    .where(
      and(
        eq(analyses.status, 'completed'),
        isNull(analyses.deletedAt),
        lt(analyses.updatedAt, completedCutoff),
        stillHasData,
      ),
    )

  return { completed: completed?.total ?? 0, failed: failed?.total ?? 0 }
}

async function collectCandidatePaths(
  client: AnalysisPurgeClient,
  status: 'completed' | 'failed',
  cutoff: Date,
): Promise<Map<string, { cv: string | null; proof: string | null }>> {
  const rows = await client
    .select({
      id: analyses.id,
      cv: analyses.cvStoragePath,
      proof: analyses.shareProofPath,
    })
    .from(analyses)
    .where(
      and(
        eq(analyses.status, status),
        isNull(analyses.deletedAt),
        lt(analyses.updatedAt, cutoff),
        stillHasData,
      ),
    )
  return new Map(rows.map((row) => [row.id, { cv: row.cv, proof: row.proof }]))
}

async function anonymizeExpired(
  client: AnalysisPurgeClient,
  status: 'completed' | 'failed',
  cutoff: Date,
  candidateIds: string[],
): Promise<Set<string>> {
  if (candidateIds.length === 0) return new Set()
  const updated = await client
    .update(analyses)
    .set({ ...ANALYSIS_ANONYMIZED_FIELDS, deletedAt: new Date() })
    .where(
      and(
        inArray(analyses.id, candidateIds),
        eq(analyses.status, status),
        isNull(analyses.deletedAt),
        lt(analyses.updatedAt, cutoff),
      ),
    )
    .returning({ id: analyses.id })
  return new Set(updated.map((row) => row.id))
}

/**
 * Anonimisasi analisis yang melewati retensi + unlink file CV & share proof.
 * Guard status + cutoff pada UPDATE menjaga race: baris yang di-retry admin
 * (status berubah, updated_at segar) tidak ikut dianonimkan dan filenya tidak
 * disentuh — unlink hanya untuk baris yang benar-benar ter-update.
 */
export async function purgeExpiredAnalyses(
  now: Date,
  client: AnalysisPurgeClient,
  options?: AnalysisPurgeOptions,
): Promise<AnalysisPurgeResult> {
  const completedCutoff = options && 'retentionDays' in options
    ? getAnalysisRetentionCutoff(now, options.retentionDays ?? null)
    : getAnalysisRetentionCutoff(now)
  const failedCutoff = getAnalysisFailedRetentionCutoff(now)

  const completedCandidates = completedCutoff === null
    ? new Map<string, { cv: string | null; proof: string | null }>()
    : await collectCandidatePaths(client, 'completed', completedCutoff)
  const failedCandidates = await collectCandidatePaths(client, 'failed', failedCutoff)

  const completedIds = completedCutoff === null
    ? new Set<string>()
    : await anonymizeExpired(
        client,
        'completed',
        completedCutoff,
        [...completedCandidates.keys()],
      )
  const failedIds = await anonymizeExpired(
    client,
    'failed',
    failedCutoff,
    [...failedCandidates.keys()],
  )

  const paths: string[] = []
  for (const [id, file] of completedCandidates) {
    if (!completedIds.has(id)) continue
    if (file.cv) paths.push(file.cv)
    if (file.proof) paths.push(file.proof)
  }
  for (const [id, file] of failedCandidates) {
    if (!failedIds.has(id)) continue
    if (file.cv) paths.push(file.cv)
    if (file.proof) paths.push(file.proof)
  }

  const files: AnalysisPurgeFiles = { collected: paths.length, removed: 0, missing: 0, errors: 0 }
  for (const filePath of paths) {
    const outcome = await removeFileSafe(filePath)
    if (outcome === 'removed') files.removed += 1
    else if (outcome === 'missing') files.missing += 1
    else files.errors += 1
  }

  return {
    completed: completedCutoff === null
      ? { candidates: 0, anonymized: 0, skipped: true }
      : { candidates: completedCandidates.size, anonymized: completedIds.size },
    failed: { candidates: failedCandidates.size, anonymized: failedIds.size },
    files,
  }
}
