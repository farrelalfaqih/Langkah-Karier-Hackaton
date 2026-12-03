import { unlink } from 'node:fs/promises'

import { and, eq, isNull } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { ANALYSIS_ANONYMIZED_FIELDS } from '../lib/analysis-anonymize'

export type AnalysisDeleteClient = typeof appDb

export class AnalysisChangeError extends Error {
  constructor(message: string, public status = 409) {
    super(message)
  }
}

async function removeStoredFile(filePath: string | null) {
  if (!filePath) return
  try {
    await unlink(filePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('[analysis delete] file cleanup failed:', filePath, error)
    }
  }
}

export async function softDeleteAnalysis(
  analysisId: string,
  userId: string,
  client: AnalysisDeleteClient,
  deps: { now?: () => Date; removeFile?: (filePath: string | null) => Promise<void> } = {},
): Promise<{ cv: string | null; share: string | null }> {
  const getNow = deps.now ?? (() => new Date())
  const files = await client.transaction(async (tx) => {
    const [analysis] = await tx
      .select({
        id: analyses.id,
        status: analyses.status,
        cvStoragePath: analyses.cvStoragePath,
        shareProofPath: analyses.shareProofPath,
      })
      .from(analyses)
      .where(
        and(
          eq(analyses.id, analysisId),
          eq(analyses.userId, userId),
          isNull(analyses.deletedAt),
        ),
      )
      .for('update')
      .limit(1)

    if (!analysis) {
      throw new AnalysisChangeError('Analisis tidak ditemukan.', 404)
    }
    if (!['completed', 'failed', 'cancelled'].includes(analysis.status)) {
      throw new AnalysisChangeError('Analisis yang sedang berjalan belum dapat dihapus.')
    }

    const now = getNow()
    await tx
      .update(analyses)
      .set({
        ...ANALYSIS_ANONYMIZED_FIELDS,
        deletedAt: now,
        updatedAt: now,
      })
      .where(eq(analyses.id, analysis.id))

    return { cv: analysis.cvStoragePath, share: analysis.shareProofPath }
  })

  const unlinkFile = deps.removeFile ?? removeStoredFile
  await Promise.all([unlinkFile(files.cv), unlinkFile(files.share)])
  return files
}
