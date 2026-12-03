import { rmdir } from 'fs/promises'
import path from 'path'

import { and, asc, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { removeFileSafe } from '@/lib/file-cleanup'
import {
  CV_STORAGE_ROOT,
  getCvFileRetentionCutoff,
  getCvFileRetentionDays,
  isSafeCvPath,
} from '../lib/cv-storage'

export type CvFileRetentionClient = typeof appDb

const RETENTION_BATCH_SIZE = 200

export interface CvFileRetentionResult {
  mode: 'dry-run' | 'apply'
  retentionDays: number
  candidates: number
  purged: number
  files: {
    removed: number
    missing: number
    errors: number
  }
}

export interface PurgeExpiredCvFilesDeps {
  retentionDays?: number
  storageRoot?: string
  removeFile?: typeof removeFileSafe
  removeEmptyDir?: (dirPath: string) => Promise<void>
}

export async function purgeExpiredCvFiles(
  mode: 'dry-run' | 'apply',
  client: CvFileRetentionClient,
  now: Date = new Date(),
  deps: PurgeExpiredCvFilesDeps = {},
): Promise<CvFileRetentionResult> {
  const retentionDays = deps.retentionDays ?? getCvFileRetentionDays()
  const cutoff = getCvFileRetentionCutoff(now, retentionDays)
  const storageRoot = deps.storageRoot ?? CV_STORAGE_ROOT
  const removeFile = deps.removeFile ?? removeFileSafe
  const removeEmptyDir =
    deps.removeEmptyDir ??
    (async (dirPath: string) => {
      await rmdir(dirPath)
    })

  // ATURAN UTAMA: jangan pernah menghapus PDF jika cv_text masih NULL.
  const candidateCondition = and(
    eq(analyses.status, 'completed'),
    isNull(analyses.deletedAt),
    isNotNull(analyses.cvStoragePath),
    isNotNull(analyses.cvText),
    isNotNull(analyses.completedAt),
    lt(analyses.completedAt, cutoff),
  )

  if (mode === 'dry-run') {
    const [row] = await client
      .select({ total: sql<number>`count(*)::int` })
      .from(analyses)
      .where(candidateCondition)

    return {
      mode: 'dry-run',
      retentionDays,
      candidates: Number(row?.total ?? 0),
      purged: 0,
      files: { removed: 0, missing: 0, errors: 0 },
    }
  }

  let candidates = 0
  let purged = 0
  const files = { removed: 0, missing: 0, errors: 0 }

  while (true) {
    const claimed = await client.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: analyses.id,
          cvStoragePath: analyses.cvStoragePath,
        })
        .from(analyses)
        .where(candidateCondition)
        .orderBy(asc(analyses.completedAt), asc(analyses.id))
        .limit(RETENTION_BATCH_SIZE)
        .for('update', { skipLocked: true })

      if (rows.length === 0) return []

      const ids = rows.map((row) => row.id)
      // Jangan ubah updated_at (dipakai proxy purge 90 hari untuk baris lama).
      const updated = await tx
        .update(analyses)
        .set({
          cvStoragePath: null,
          cvFilePurgedAt: now,
          updatedAt: analyses.updatedAt,
        })
        .where(and(inArray(analyses.id, ids), candidateCondition))
        .returning({ id: analyses.id })

      const updatedIds = new Set(updated.map((row) => row.id))
      return rows.filter((row) => updatedIds.has(row.id))
    })

    if (claimed.length === 0) break

    candidates += claimed.length
    purged += claimed.length

    for (const row of claimed) {
      const filePath = row.cvStoragePath
      if (!filePath || !isSafeCvPath(filePath, storageRoot)) {
        console.error('CV_RETENTION_UNSAFE_PATH')
        files.errors += 1
        continue
      }

      const outcome = await removeFile(filePath)
      if (outcome === 'removed') files.removed += 1
      else if (outcome === 'missing') files.missing += 1
      else files.errors += 1

      const parentDir = path.dirname(path.resolve(filePath))
      if (isSafeCvPath(parentDir, storageRoot)) {
        await removeEmptyDir(parentDir).catch(() => undefined)
      }
    }
  }

  return {
    mode: 'apply',
    retentionDays,
    candidates,
    purged,
    files,
  }
}
