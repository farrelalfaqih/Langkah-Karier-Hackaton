import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { getCurrentUser } from '@/features/auth/server'
import { createAnalysisPdfDownload } from '@/features/analysis/server/analysis-pdf-download'

export const runtime = 'nodejs'

export const GET = createAnalysisPdfDownload({
  getUser: getCurrentUser,
  getAnalysis: async (id, userId) => {
    const [row] = await db.select({ id: analyses.id, userId: analyses.userId, status: analyses.status,
      deletedAt: analyses.deletedAt, candidateName: analyses.candidateName, targetRole: analyses.targetRole,
      careerLevel: analyses.careerLevel, cvFilename: analyses.cvFilename, createdAt: analyses.createdAt, result: analyses.result,
    }).from(analyses).where(and(eq(analyses.id, id), eq(analyses.userId, userId), isNull(analyses.deletedAt))).limit(1)
    return row
  },
})
