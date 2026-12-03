import { db } from '@/db'
import { createAdminCvFileHandler } from '@/features/analysis/server/admin-cv-file'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'

export const GET = createAdminCvFileHandler({
  getDb: async () => db,
  getUser: getCurrentUser,
  isAdminEmail,
})
