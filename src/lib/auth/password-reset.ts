import crypto from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { passwordResetTokens, users } from '@/db/schema/auth'

export const PASSWORD_RESET_TTL_SECONDS = 60 * 60

export function generatePasswordResetToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashPasswordResetToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function createPasswordResetToken(userId: string) {
  const token = generatePasswordResetToken()
  const tokenHash = hashPasswordResetToken(token)
  const expiresAt = new Date(
    Date.now() + PASSWORD_RESET_TTL_SECONDS * 1000,
  )

  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(passwordResetTokens.userId, userId),
        isNull(passwordResetTokens.usedAt),
      ),
    )

  await db.insert(passwordResetTokens).values({
    userId,
    tokenHash,
    expiresAt,
  })

  return token
}

export async function verifyPasswordResetToken(token: string) {
  const tokenHash = hashPasswordResetToken(token)
  const now = new Date()

  const result = await db
    .select({
      token: passwordResetTokens,
      user: users,
    })
    .from(passwordResetTokens)
    .innerJoin(users, eq(passwordResetTokens.userId, users.id))
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .limit(1)

  return result[0] ?? null
}

export async function markPasswordResetTokenUsed(tokenId: string) {
  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(passwordResetTokens.id, tokenId),
        isNull(passwordResetTokens.usedAt),
      ),
    )
}
