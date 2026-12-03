import { eq, inArray, lt, sql } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { resumeDocuments, resumeVersions, resumes } from '@/db/schema/resumes'
import { removeFileSafe } from '@/lib/file-cleanup'
import { getResumeArchiveCutoff, getResumeArchiveRetentionDays } from '../lib/resume-archive-retention'

/**
 * Klien database disuntikkan (bukan diimpor saat runtime) supaya service
 * ini bisa diuji dengan database isolat tanpa DATABASE_URL.
 */
export type ResumePurgeClient = typeof appDb

export async function countArchivedResumesPastRetention(client: ResumePurgeClient) {
  const cutoff = getResumeArchiveCutoff(
    new Date(),
    getResumeArchiveRetentionDays(),
  )

  const [row] = await client
    .select({ count: sql<number>`count(*)::int` })
    .from(resumes)
    .where(lt(resumes.deletedAt, cutoff))

  return row?.count ?? 0
}

/**
 * CV yang dihapus user diarsipkan (deletedAt) selama masa retensi, lalu
 * dihapus permanen bersama seluruh versi isinya oleh job harian.
 *
 * Urutan sengaja DB dulu, file belakangan: bila transaksi gagal, tidak ada
 * file yang hilang; bila unlink gagal, baris DB tetap terhapus — sisanya
 * hanya file yatim yang tertangkap inventaris, bukan data yang hilang.
 * Error unlink tidak pernah menggagalkan hasil purge.
 */
export async function purgeArchivedResumes(client: ResumePurgeClient) {
  const retentionDays = getResumeArchiveRetentionDays()
  const cutoff = getResumeArchiveCutoff(new Date(), retentionDays)

  let storagePaths: string[] = []
  const result = await client.transaction(async (tx) => {
    const ids = (await tx
      .select({ id: resumes.id })
      .from(resumes)
      .where(lt(resumes.deletedAt, cutoff))).map((row) => row.id)

    if (ids.length === 0) return { deletedCount: 0 }

    const documents = await tx
      .select({ storagePath: resumeDocuments.storagePath })
      .from(resumeDocuments)
      .innerJoin(resumeVersions, eq(resumeDocuments.resumeVersionId, resumeVersions.id))
      .where(inArray(resumeVersions.resumeId, ids))
    storagePaths = documents
      .map((document) => document.storagePath)
      .filter((storagePath) => storagePath.length > 0)

    await tx.delete(resumeVersions).where(inArray(resumeVersions.resumeId, ids))
    await tx.delete(resumes).where(inArray(resumes.id, ids))

    return { deletedCount: ids.length }
  })

  const fileCleanup = { collected: storagePaths.length, removed: 0, missing: 0, errors: 0 }
  for (const storagePath of storagePaths) {
    const outcome = await removeFileSafe(storagePath)
    if (outcome === 'removed') fileCleanup.removed += 1
    else if (outcome === 'missing') fileCleanup.missing += 1
    else fileCleanup.errors += 1
  }

  return { ...result, retentionDays, cutoff, fileCleanup }
}
