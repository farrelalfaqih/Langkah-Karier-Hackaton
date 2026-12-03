import { db } from '@/db'
import { getCurrentUser } from '@/features/auth/server'
import { createJobCatalogue } from '../services/job-catalogue.service'
import { createJobCatalogueHandlers } from './job-catalogue-handler'

export const jobCatalogueHandlers = createJobCatalogueHandlers({ getUser: getCurrentUser, ...createJobCatalogue(db) })
