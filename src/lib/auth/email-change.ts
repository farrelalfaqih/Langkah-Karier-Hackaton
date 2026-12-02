import crypto from 'node:crypto'
import { and, eq, gt, isNull, ne } from 'drizzle-orm'

import { db } from '@/db'
import { emailChangeRequests, sessions, users } from '@/db/schema/auth'

export const EMAIL_CHANGE_TTL_SECONDS = 60 * 60

export class EmailChangeConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EmailChangeConflictError'
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function generateEmailChangeToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashEmailChangeToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex')
}

export async function createEmailChangeRequest(
  userId: string,
  newEmailInput: string,
) {
  const newEmail = normalizeEmail(newEmailInput)
  const token = generateEmailChangeToken()
  const tokenHash = hashEmailChangeToken(token)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + EMAIL_CHANGE_TTL_SECONDS * 1000)

  const request = await db.transaction(async (tx) => {
    const [pendingForAnotherUser] = await tx
      .select({ id: emailChangeRequests.id })
      .from(emailChangeRequests)
      .where(and(
        eq(emailChangeRequests.newEmail, newEmail),
        ne(emailChangeRequests.userId, userId),
        isNull(emailChangeRequests.completedAt),
        isNull(emailChangeRequests.cancelledAt),
        gt(emailChangeRequests.expiresAt, now),
      ))
      .limit(1)

    if (pendingForAnotherUser) {
      throw new EmailChangeConflictError(
        'Email tersebut sedang menunggu konfirmasi untuk akun lain.',
      )
    }

    await tx
      .update(emailChangeRequests)
      .set({ cancelledAt: now })
      .where(and(
        eq(emailChangeRequests.userId, userId),
        isNull(emailChangeRequests.completedAt),
        isNull(emailChangeRequests.cancelledAt),
      ))

    const [created] = await tx
      .insert(emailChangeRequests)
      .values({
        userId,
        newEmail,
        tokenHash,
        expiresAt,
      })
      .returning({
        id: emailChangeRequests.id,
        newEmail: emailChangeRequests.newEmail,
        expiresAt: emailChangeRequests.expiresAt,
      })

    return created
  })

  if (!request) {
    throw new Error('Permintaan perubahan email gagal dibuat.')
  }

  return { ...request, token }
}

export async function cancelEmailChangeRequest(requestId: string) {
  await db
    .update(emailChangeRequests)
    .set({ cancelledAt: new Date() })
    .where(and(
      eq(emailChangeRequests.id, requestId),
      isNull(emailChangeRequests.completedAt),
      isNull(emailChangeRequests.cancelledAt),
    ))
}

export type VerifyEmailChangeResult =
  | { status: 'ok'; userId: string; email: string }
  | { status: 'invalid' }
  | { status: 'email_taken' }

export async function verifyEmailChangeToken(
  token: string,
): Promise<VerifyEmailChangeResult> {
  const tokenHash = hashEmailChangeToken(token)
  const now = new Date()

  return db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(emailChangeRequests)
      .where(and(
        eq(emailChangeRequests.tokenHash, tokenHash),
        isNull(emailChangeRequests.completedAt),
        isNull(emailChangeRequests.cancelledAt),
        gt(emailChangeRequests.expiresAt, now),
      ))
      .for('update')
      .limit(1)

    if (!request) {
      return { status: 'invalid' as const }
    }

    const [emailOwner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(
        eq(users.email, request.newEmail),
        ne(users.id, request.userId),
      ))
      .limit(1)

    if (emailOwner) {
      await tx
        .update(emailChangeRequests)
        .set({ cancelledAt: now })
        .where(eq(emailChangeRequests.id, request.id))

      return { status: 'email_taken' as const }
    }

    const [updatedUser] = await tx
      .update(users)
      .set({
        email: request.newEmail,
        emailVerifiedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, request.userId))
      .returning({ id: users.id, email: users.email })

    if (!updatedUser) {
      return { status: 'invalid' as const }
    }

    await tx
      .update(emailChangeRequests)
      .set({ completedAt: now })
      .where(eq(emailChangeRequests.id, request.id))

    await tx
      .update(emailChangeRequests)
      .set({ cancelledAt: now })
      .where(and(
        eq(emailChangeRequests.userId, request.userId),
        ne(emailChangeRequests.id, request.id),
        isNull(emailChangeRequests.completedAt),
        isNull(emailChangeRequests.cancelledAt),
      ))

    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(
        eq(sessions.userId, request.userId),
        isNull(sessions.revokedAt),
      ))

    return {
      status: 'ok' as const,
      userId: updatedUser.id,
      email: updatedUser.email,
    }
  })
}
