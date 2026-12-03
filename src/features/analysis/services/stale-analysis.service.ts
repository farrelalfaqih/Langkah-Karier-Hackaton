import 'server-only'

import { and, eq, inArray, isNull, lte } from 'drizzle-orm'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { getStaleAnalysisCutoff } from '@/features/analysis/lib/stale-analysis'
import { recoverStaleAnalysis } from '@/features/wallet/services/wallet.service'

export async function recoverStaleAnalysesForUser(
  userId: string,
  options?: {
    analysisId?: string
    now?: Date
  },
) {
  const now = options?.now ?? new Date()
  const cutoff = getStaleAnalysisCutoff(now)

  const conditions = [
    eq(analyses.userId, userId),
    inArray(analyses.status, ['queued', 'processing']),
    lte(analyses.updatedAt, cutoff),
    isNull(analyses.deletedAt),
  ]

  if (options?.analysisId) {
    conditions.push(eq(analyses.id, options.analysisId))
  }

  const staleRows = await db
    .select({ id: analyses.id })
    .from(analyses)
    .where(and(...conditions))
    .limit(5)

  const recovered = []

  for (const row of staleRows) {
    try {
      const result = await recoverStaleAnalysis({
        analysisId: row.id,
        userId,
        cutoff,
        now,
      })

      if (result.recovered) {
        recovered.push({
          analysisId: row.id,
          creditsReleased: result.creditsReleased,
        })
      }
    } catch (error) {
      console.error('[analysis.recovery] Recovery failed.', {
        analysisId: row.id,
        message: error instanceof Error ? error.message : 'Unknown recovery error',
      })
    }
  }

  if (recovered.length > 0) {
    console.warn('[analysis.recovery] Stale analyses recovered.', {
      count: recovered.length,
      analyses: recovered,
    })
  }

  return recovered
}
