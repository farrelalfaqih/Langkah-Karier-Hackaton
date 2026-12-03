import { readFile } from 'fs/promises'

import { and, asc, eq, gt, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  CV_STORAGE_ROOT,
  CV_TEXT_MAX_CHARS,
  isSafeCvPath,
} from '@/features/analysis/lib/cv-storage'
import { extractCVText } from '@/features/analysis/services/extraction.service'
import { CV_TEXT_MIN_CHARS } from '@/features/resume-builder/services/cv-import.service'

export type CvTextBackfillClient = typeof appDb

const BACKFILL_BATCH_SIZE = 50

export interface CvTextBackfillResult {
  mode: 'dry-run' | 'apply'
  candidates: number
  filled: number
  unreadable: number
  missingFile: number
  errors: number
}

export interface CvTextBackfillDeps {
  storageRoot?: string
  readPdf?: (filePath: string) => Promise<Buffer>
  extractPdfText?: typeof extractCVText
}

export async function runCvTextBackfill(
  mode: 'dry-run' | 'apply',
  client: CvTextBackfillClient,
  deps: CvTextBackfillDeps = {},
): Promise<CvTextBackfillResult> {
  const storageRoot = deps.storageRoot ?? CV_STORAGE_ROOT
  const readPdf = deps.readPdf ?? readFile
  const extractPdfText = deps.extractPdfText ?? extractCVText

  const baseCondition = and(
    eq(analyses.status, 'completed'),
    isNull(analyses.deletedAt),
    isNull(analyses.cvText),
    isNotNull(analyses.cvStoragePath),
  )

  if (mode === 'dry-run') {
    const [row] = await client
      .select({ total: sql<number>`count(*)::int` })
      .from(analyses)
      .where(baseCondition)

    return {
      mode: 'dry-run',
      candidates: Number(row?.total ?? 0),
      filled: 0,
      unreadable: 0,
      missingFile: 0,
      errors: 0,
    }
  }

  let candidates = 0
  let filled = 0
  let unreadable = 0
  let missingFile = 0
  let errors = 0
  let cursor: { createdAt: Date; id: string } | null = null

  while (true) {
    const cursorCondition: SQL | undefined = cursor
      ? or(
          gt(analyses.createdAt, cursor.createdAt),
          and(
            eq(analyses.createdAt, cursor.createdAt),
            gt(analyses.id, cursor.id),
          ),
        )
      : undefined

    const rows: Array<{
      id: string
      createdAt: Date
      cvStoragePath: string | null
    }> = await client
      .select({
        id: analyses.id,
        createdAt: analyses.createdAt,
        cvStoragePath: analyses.cvStoragePath,
      })
      .from(analyses)
      .where(cursorCondition ? and(baseCondition, cursorCondition) : baseCondition)
      .orderBy(asc(analyses.createdAt), asc(analyses.id))
      .limit(BACKFILL_BATCH_SIZE)

    if (rows.length === 0) break

    for (const row of rows) {
      candidates += 1
      cursor = { createdAt: row.createdAt, id: row.id }

      const filePath = row.cvStoragePath
      if (!filePath || !isSafeCvPath(filePath, storageRoot)) {
        errors += 1
        continue
      }

      let buffer: Buffer
      try {
        buffer = await readPdf(filePath)
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        if (code === 'ENOENT') {
          missingFile += 1
        } else {
          console.error('BACKFILL_CV_READ_FAILED', code ?? 'UNKNOWN_ERROR')
          errors += 1
        }
        continue
      }

      let extractedText = ''
      try {
        const extracted = await extractPdfText(buffer)
        extractedText = extracted.text.trim()
      } catch (error) {
        console.error(
          'BACKFILL_CV_EXTRACT_FAILED',
          error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        )
        errors += 1
        continue
      }

      if (extractedText.length < CV_TEXT_MIN_CHARS) {
        unreadable += 1
        continue
      }

      const [updated] = await client
        .update(analyses)
        .set({
          cvText: extractedText.slice(0, CV_TEXT_MAX_CHARS),
        })
        .where(and(eq(analyses.id, row.id), isNull(analyses.cvText)))
        .returning({ id: analyses.id })

      if (updated) {
        filled += 1
      }
    }
  }

  return {
    mode: 'apply',
    candidates,
    filled,
    unreadable,
    missingFile,
    errors,
  }
}
