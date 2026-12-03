import crypto from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import type { db as appDb } from '@/db'
import { sessions, users } from '@/db/schema/auth'

export type SessionDbClient = typeof appDb

async function getDb(client?: SessionDbClient): Promise<SessionDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

export const SESSION_COOKIE_NAME = 'lk_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashSessionToken(token: string): string {
  return crypto
    .createHash('sha256')
    .update(token, 'utf8')
    .digest('hex')
}

export async function createSession(
  userId: string,
  client?: SessionDbClient,
): Promise<string> {
  const activeDb = await getDb(client)
  const token = generateSessionToken()
  const tokenHash = hashSessionToken(token)

  const expiresAt = new Date(
    Date.now() + SESSION_TTL_SECONDS * 1000,
  )

  await activeDb.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  })

  return token
}

export async function getSession(
  token: string,
  client?: SessionDbClient,
) {
  if (!token) {
    return null
  }

  const activeDb = await getDb(client)
  const tokenHash = hashSessionToken(token)

  const result = await activeDb
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
        isNull(users.deletedAt),
      ),
    )
    .limit(1)

  return result[0] ?? null
}

export async function revokeSession(
  token: string,
  client?: SessionDbClient,
): Promise<void> {
  if (!token) {
    return
  }

  const activeDb = await getDb(client)
  const tokenHash = hashSessionToken(token)

  await activeDb
    .update(sessions)
    .set({
      revokedAt: new Date(),
    })
    .where(eq(sessions.tokenHash, tokenHash))
}

export async function revokeAllUserSessions(
  userId: string,
  client?: SessionDbClient,
): Promise<void> {
  const activeDb = await getDb(client)

  await activeDb
    .update(sessions)
    .set({
      revokedAt: new Date(),
    })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
      ),
    )
}
