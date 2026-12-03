import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import { createDraftFromAnalysisHandler } from '@/features/resume-builder/server/draft-from-analysis'

export const runtime = 'nodejs'
export const maxDuration = 120

export const POST = createDraftFromAnalysisHandler({
  getDb: async () => db,
  getUser: getCurrentUser,
})
