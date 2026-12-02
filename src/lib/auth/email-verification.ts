import crypto from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@/db'
import { emailVerificationTokens, users } from '@/db/schema/auth'

export const EMAIL_VERIFICATION_TTL_SECONDS = 60 * 60 * 24

export function generateEmailVerificationToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashEmailVerificationToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function createEmailVerificationToken(userId: string) {
  const token = generateEmailVerificationToken()
  const tokenHash = hashEmailVerificationToken(token)
  const expiresAt = new Date(
    Date.now() + EMAIL_VERIFICATION_TTL_SECONDS * 1000,
  )

  await db.transaction(async (tx) => {
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.userId, userId),
          isNull(emailVerificationTokens.usedAt),
        ),
      )

    await tx.insert(emailVerificationTokens).values({
      userId,
      tokenHash,
      expiresAt,
    })

    // A resend is user activity. Refreshing updatedAt gives the user a full
    // retention window before an unverified account can be cleaned up.
    await tx
      .update(users)
      .set({ updatedAt: new Date() })
      .where(eq(users.id, userId))
  })

  return token
}

export type EmailVerificationOutcome =
  | { status: 'verified'; user: typeof users.$inferSelect }
  | { status: 'already_verified'; user: typeof users.$inferSelect }
  | { status: 'used' }
  | { status: 'expired' }
  | { status: 'not_found' }

/**
 * Memeriksa token verifikasi dan mengembalikan sebab yang spesifik, bukan hanya
 * ada/tidak. Route pemanggil perlu membedakan "sudah dipakai" dari "kadaluarsa"
 * agar klik ulang (atau pemindaian tautan oleh klien email) tidak dilaporkan
 * sebagai link kadaluarsa padahal akunnya sudah terverifikasi.
 */
export async function verifyEmailVerificationToken(
  token: string,
): Promise<EmailVerificationOutcome> {
  const tokenHash = hashEmailVerificationToken(token)
  const now = new Date()

  const [record] = await db
    .select({
      token: emailVerificationTokens,
      user: users,
    })
    .from(emailVerificationTokens)
    .innerJoin(users, eq(emailVerificationTokens.userId, users.id))
    .where(eq(emailVerificationTokens.tokenHash, tokenHash))
    .limit(1)

  if (!record) {
    return { status: 'not_found' }
  }

  if (record.token.usedAt) {
    // Token sudah terpakai. Bila akunnya memang sudah terverifikasi, ini klik
    // ulang atau pembukaan otomatis tautan yang sama — jawab sukses agar
    // pengguna tidak melihat error.
    return record.user.emailVerifiedAt
      ? { status: 'already_verified', user: record.user }
      : { status: 'used' }
  }

  if (record.token.expiresAt <= now) {
    return { status: 'expired' }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.id, record.token.id),
          isNull(emailVerificationTokens.usedAt),
        ),
      )

    await tx
      .update(users)
      .set({
        emailVerifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, record.user.id))
  })

  return { status: 'verified', user: record.user }
}
