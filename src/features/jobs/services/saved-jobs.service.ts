import 'server-only'

import { db } from '@/db'
import { createSavedJobsService } from './saved-jobs.store'

const productionSavedJobs = createSavedJobsService(db)

export const getSavedJobIds = productionSavedJobs.getSavedJobIds
export const isJobSaved = productionSavedJobs.isJobSaved
export const saveJob = productionSavedJobs.saveJob
export const removeSavedJob = productionSavedJobs.removeSavedJob
export const listSavedJobs = productionSavedJobs.listSavedJobs
