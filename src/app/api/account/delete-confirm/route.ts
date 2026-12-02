import { db } from '@/db'
import { createDeleteConfirmHandler } from '@/features/account/services/account-deletion.service'
import { getCurrentUser } from '@/features/auth/server'

export const runtime = 'nodejs'

export const POST = createDeleteConfirmHandler({
  getDb: async () => db,
  getUser: getCurrentUser,
})
