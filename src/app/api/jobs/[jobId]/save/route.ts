import { getCurrentUser } from '@/features/auth/server'
import { createSavedJobHandlers } from '@/features/jobs/server/saved-job-handler'
import {
  removeSavedJob,
  saveJob,
} from '@/features/jobs/services/saved-jobs.service'

export const runtime = 'nodejs'

const handlers = createSavedJobHandlers({
  getUser: getCurrentUser,
  save: saveJob,
  remove: removeSavedJob,
})

export const POST = handlers.POST
export const DELETE = handlers.DELETE
