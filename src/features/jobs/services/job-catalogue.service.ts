import { and, asc, desc, eq, gt, ilike, or, sql } from 'drizzle-orm'
import { jobs, jobSources } from '@/db/schema/jobs'
import type { JobDatabase } from './job-ingest.store'

export type JobCategory = 'administration' | 'marketing' | 'design' | 'technology' | 'finance' | 'human_resources'
export interface JobSearch { page: number; limit: number; q?: string; provider?: string; city?: string; workMode?: string; employmentType?: string; category?: JobCategory; sort?: 'newest' | 'title' }

function categoryFilter(category?: JobCategory) {
  const patterns: Record<JobCategory, string[]> = {
    administration: ['admin', 'office', 'secretary', 'operational'],
    marketing: ['marketing', 'social media', 'content', 'communication', 'sales'],
    design: ['design', 'designer', 'creative', 'ui/ux'],
    technology: ['developer', 'engineer', 'software', 'information technology', ' it ', 'cyber', 'data'],
    finance: ['finance', 'accounting', 'accountant', 'tax', 'audit'],
    human_resources: ['human resource', 'recruit', 'talent acquisition', 'people operations', 'hr '],
  }
  return category ? or(...patterns[category].map((pattern) => ilike(jobs.title, `%${pattern}%`))) : undefined
}

export function createJobCatalogue(database: JobDatabase) {
  const visible = (now: Date) => and(eq(jobSources.status, 'active'), gt(jobSources.expiresAt, now))
  return {
    async list(input: JobSearch, now = new Date()) {
      const q = input.q ? `%${input.q.replace(/[\\%_]/g, '\\$&')}%` : undefined
      const where = and(visible(now), q ? or(ilike(jobs.title, q), ilike(jobs.company, q), ilike(sql`${jobs.payload}->>'locationText'`, q)) : undefined,
        input.provider ? eq(jobSources.provider, input.provider) : undefined,
        input.city ? ilike(jobs.city, `%${input.city.replace(/[\\%_]/g, '\\$&')}%`) : undefined,
        input.workMode ? eq(jobs.workMode, input.workMode) : undefined,
        input.employmentType ? eq(jobs.employmentType, input.employmentType) : undefined,
        categoryFilter(input.category))
      // Read count and page in one snapshot while ingest may be updating listings.
      return database.transaction(async tx => {
        const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(jobs).innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(where)
        const items = await tx.select({ id: jobs.id, ...summaryFields }).from(jobs).innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(where)
          .orderBy(input.sort === 'title' ? asc(jobs.title) : desc(jobSources.lastVerifiedAt), asc(jobs.id)).offset((input.page - 1) * input.limit).limit(input.limit)
        return { items, page: input.page, limit: input.limit, total: count.total }
      }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
    },
    async detail(id: string, now = new Date()) {
      const [item] = await database.select({
        id: jobs.id,
        payload: jobs.payload,
        descriptionImagePath: jobs.descriptionImagePath,
        descriptionImageAlt: jobs.descriptionImageAlt,
        ...sourceFields,
      }).from(jobs)
        .innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(and(eq(jobs.id, id), visible(now))).limit(1)
      return item
    },
  }
}
const sourceFields = { provider: jobSources.provider, namespace: jobSources.namespace,
  lastVerifiedAt: jobSources.lastVerifiedAt, expiresAt: jobSources.expiresAt }
const summaryFields = { title: jobs.title, company: jobs.company, city: jobs.city, countryCode: jobs.countryCode,
  workMode: jobs.workMode, employmentType: jobs.employmentType, careerLevel: jobs.careerLevel, ...sourceFields }
