import { db } from '@/db'
import { createJobIngestStore } from '../services/job-ingest.store'
import { createJobIngestHandlers } from './job-ingest-handler'

export const jobIngestHandlers = createJobIngestHandlers(createJobIngestStore(db))
