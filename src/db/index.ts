import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'

import * as authSchema from './schema/auth'
import * as analysesSchema from './schema/analyses'
import * as resumesSchema from './schema/resumes'
import * as jobApplicationsSchema from './schema/job-applications'
import * as walletSchema from './schema/wallet'
import * as jobsSchema from './schema/jobs'
import * as blogSchema from './schema/blog'
import * as tryoutsSchema from './schema/tryouts'
import * as trainingSchema from './schema/training'
import * as learningSchema from './schema/learning'
import * as todosSchema from './schema/todos'

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not configured')
}

const globalForDb = globalThis as unknown as {
  __lkPostgresClient?: ReturnType<typeof postgres>
}

export const sql =
  globalForDb.__lkPostgresClient ??
  postgres(databaseUrl, {
    max: Number(process.env.DB_POOL_MAX ?? 8),
    idle_timeout: 20,
    connect_timeout: 10,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__lkPostgresClient = sql
}

export const db = drizzle(sql, {
  schema: {
    ...authSchema,
    ...analysesSchema,
    ...resumesSchema,
    ...jobApplicationsSchema,
    ...walletSchema,
    ...jobsSchema,
    ...blogSchema,
    ...tryoutsSchema,
    ...trainingSchema,
    ...learningSchema,
    ...todosSchema,
  },
})

export * from './schema/wallet'
