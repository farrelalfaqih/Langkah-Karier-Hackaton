import { and, desc, eq, isNull } from 'drizzle-orm'

import type { HistoryItem } from '@/components/dashboard/HistoryDashboard'
import { db } from '@/db'
import { analyses as analysesTable } from '@/db/schema/analyses'
import type { AnalysisResult } from '@/features/analysis/types/analysis.types'
import { getAnalysisScore } from '@/features/analysis/utils/analysis.mapper'

/**
 * Daftar analisis CV milik satu pengguna untuk halaman analisis/riwayat.
 * Entri yang sudah dihapus (retensi/anonimisasi) tidak ikut ditampilkan.
 */
export async function listAnalysisHistory(userId: string): Promise<HistoryItem[]> {
  const analyses = await db.select().from(analysesTable)
    .where(and(eq(analysesTable.userId, userId), isNull(analysesTable.deletedAt)))
    .orderBy(desc(analysesTable.createdAt))

  return analyses.map((analysis) => ({
    id: analysis.id,
    targetRole: analysis.targetRole,
    candidateName: analysis.candidateName,
    cvFilename: analysis.cvFilename,
    createdAt: analysis.createdAt.toISOString(),
    status: analysis.status,
    score: getAnalysisScore(analysis.result as AnalysisResult | null),
  }))
}
