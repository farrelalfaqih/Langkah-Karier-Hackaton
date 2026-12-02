import { and, count, inArray, isNull, lt } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { users } from '@/db/schema/auth'
import {
  getUnverifiedAccountCutoff,
  getUnverifiedAccountRetentionDays,
} from '@/lib/auth/unverified-retention'

export type UnverifiedCleanupClient = typeof appDb

async function getDb(
  client?: UnverifiedCleanupClient,
): Promise<UnverifiedCleanupClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

const DEFAULT_BATCH_SIZE = 500
const MAX_BATCH_SIZE = 5_000

function normalizeBatchSize(value?: number): number {
  if (!value) return DEFAULT_BATCH_SIZE

  return Math.min(Math.max(Math.trunc(value), 1), MAX_BATCH_SIZE)
}

export async function countExpiredUnverifiedUsers(
  now = new Date(),
  client?: UnverifiedCleanupClient,
): Promise<number> {
  const activeDb = await getDb(client)
  const cutoff = getUnverifiedAccountCutoff(now)
  const [result] = await activeDb
    .select({ value: count() })
    .from(users)
    .where(
      and(
        isNull(users.emailVerifiedAt),
        isNull(users.deletedAt),
        lt(users.updatedAt, cutoff),
      ),
    )

  return Number(result?.value ?? 0)
}

export async function cleanupExpiredUnverifiedUsers(options?: {
  now?: Date
  batchSize?: number
  client?: UnverifiedCleanupClient
}) {
  const activeDb = await getDb(options?.client)
  const now = options?.now ?? new Date()
  const retentionDays = getUnverifiedAccountRetentionDays()
  const cutoff = getUnverifiedAccountCutoff(now, retentionDays)
  const batchSize = normalizeBatchSize(options?.batchSize)
  let deletedCount = 0

  while (true) {
    const candidates = await activeDb
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          isNull(users.emailVerifiedAt),
          isNull(users.deletedAt),
          lt(users.updatedAt, cutoff),
        ),
      )
      .limit(batchSize)

    if (candidates.length === 0) break

    const deleted = await activeDb
      .delete(users)
      .where(
        and(
          inArray(
            users.id,
            candidates.map((candidate) => candidate.id),
          ),
          isNull(users.emailVerifiedAt),
          isNull(users.deletedAt),
          lt(users.updatedAt, cutoff),
        ),
      )
      .returning({ id: users.id })

    deletedCount += deleted.length

    if (candidates.length < batchSize) break
  }

  return {
    deletedCount,
    retentionDays,
    cutoff,
  }
}
