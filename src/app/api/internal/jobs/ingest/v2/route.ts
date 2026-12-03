import { jobIngestHandlers } from '@/features/jobs/server/production-ingest'

export const runtime = 'nodejs'
export const POST = jobIngestHandlers.POST
