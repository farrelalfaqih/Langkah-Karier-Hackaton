import { and, desc, eq, gt, inArray } from 'drizzle-orm'

import type { db as productionDb } from '@/db'
import { jobs, jobSources, savedJobs } from '@/db/schema/jobs'

export type SavedJobsDatabase = Pick<
  typeof productionDb,
  'select' | 'insert' | 'delete'
>

export function createSavedJobsService(database: SavedJobsDatabase) {
  return {
    async getSavedJobIds(
      userId: string,
      jobIds: string[],
    ): Promise<string[]> {
      if (jobIds.length === 0) return []

      const rows = await database
        .select({ jobId: savedJobs.jobId })
        .from(savedJobs)
        .where(
          and(
            eq(savedJobs.userId, userId),
            inArray(savedJobs.jobId, jobIds),
          ),
        )

      return rows.map((row) => row.jobId)
    },

    async isJobSaved(
      userId: string,
      jobId: string,
    ): Promise<boolean> {
      const [row] = await database
        .select({ jobId: savedJobs.jobId })
        .from(savedJobs)
        .where(
          and(
            eq(savedJobs.userId, userId),
            eq(savedJobs.jobId, jobId),
          ),
        )
        .limit(1)

      return Boolean(row)
    },

    async saveJob(
      userId: string,
      jobId: string,
      now = new Date(),
    ): Promise<boolean> {
      const [activeJob] = await database
        .select({ jobId: jobSources.jobId })
        .from(jobSources)
        .where(
          and(
            eq(jobSources.jobId, jobId),
            eq(jobSources.status, 'active'),
            gt(jobSources.expiresAt, now),
          ),
        )
        .limit(1)

      if (!activeJob) return false

      await database
        .insert(savedJobs)
        .values({ userId, jobId })
        .onConflictDoNothing({
          target: [savedJobs.userId, savedJobs.jobId],
        })

      return true
    },

    async removeSavedJob(
      userId: string,
      jobId: string,
    ): Promise<void> {
      await database
        .delete(savedJobs)
        .where(
          and(
            eq(savedJobs.userId, userId),
            eq(savedJobs.jobId, jobId),
          ),
        )
    },

    async listSavedJobs(
      userId: string,
      now = new Date(),
    ) {
      return database
        .select({
          id: jobs.id,
          title: jobs.title,
          company: jobs.company,
          city: jobs.city,
          workMode: jobs.workMode,
          employmentType: jobs.employmentType,
          lastVerifiedAt: jobSources.lastVerifiedAt,
          savedAt: savedJobs.createdAt,
        })
        .from(savedJobs)
        .innerJoin(jobs, eq(savedJobs.jobId, jobs.id))
        .innerJoin(jobSources, eq(jobSources.jobId, jobs.id))
        .where(
          and(
            eq(savedJobs.userId, userId),
            eq(jobSources.status, 'active'),
            gt(jobSources.expiresAt, now),
          ),
        )
        .orderBy(desc(savedJobs.createdAt))
    },
  }
}
