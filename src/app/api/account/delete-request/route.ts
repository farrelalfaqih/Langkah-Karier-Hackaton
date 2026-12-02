import { db } from '@/db'
import { createDeleteRequestHandler } from '@/features/account/services/account-deletion.service'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { sendAccountDeletionEmail } from '@/lib/email/resend'

export const runtime = 'nodejs'

export const POST = createDeleteRequestHandler({
  getDb: async () => db,
  getUser: getCurrentUser,
  isAdminEmail,
  consumeRateLimit: consumeWindowRateLimit,
  sendDeletionEmail: sendAccountDeletionEmail,
})
