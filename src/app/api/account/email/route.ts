import { and, eq, isNull } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { getCurrentUser } from '@/features/auth/server'
import {
  cancelEmailChangeRequest,
  createEmailChangeRequest,
  EmailChangeConflictError,
  normalizeEmail,
} from '@/lib/auth/email-change'
import { verifyPassword } from '@/lib/auth/password'
import { sendEmailChangeVerificationEmail } from '@/lib/email/resend'
import { parseJsonBody } from '@/lib/http/parse-json'

const EMAIL_RATE_LIMIT_MAX = 5
const EMAIL_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

const requestSchema = z.object({
  newEmail: z.string().trim().email('Format email baru tidak valid.'),
  currentPassword: z
    .string()
    .min(1, 'Password saat ini wajib diisi.')
    .max(200, 'Password terlalu panjang.'),
})

export async function POST(request: Request) {
  const currentUser = await getCurrentUser()

  if (!currentUser) {
    return NextResponse.json(
      { error: 'Sesi login sudah berakhir. Silakan masuk kembali.' },
      { status: 401 },
    )
  }

  try {
    const parsed = await parseJsonBody(request, requestSchema, 'Data tidak valid.')

    if (!parsed.ok) {
      return parsed.response
    }

    const rateLimit = await consumeWindowRateLimit({
      key: `account-email:${currentUser.id}`,
      limit: EMAIL_RATE_LIMIT_MAX,
      windowMs: EMAIL_RATE_LIMIT_WINDOW_MS,
    })
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan ubah email. Tunggu beberapa saat lalu coba lagi.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        },
      )
    }

    const newEmail = normalizeEmail(parsed.data.newEmail)
    const [account] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        deletedAt: users.deletedAt,
      })
      .from(users)
      .where(eq(users.id, currentUser.id))
      .limit(1)

    if (!account?.passwordHash || account.deletedAt) {
      return NextResponse.json(
        { error: 'Akun tidak dapat mengubah email dengan metode ini.' },
        { status: 400 },
      )
    }

    if (normalizeEmail(account.email) === newEmail) {
      return NextResponse.json(
        { error: 'Email baru sama dengan email yang sedang digunakan.' },
        { status: 400 },
      )
    }

    if (!await verifyPassword(parsed.data.currentPassword, account.passwordHash)) {
      return NextResponse.json(
        { error: 'Password saat ini tidak sesuai.' },
        { status: 400 },
      )
    }

    const [emailOwner] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, newEmail), isNull(users.deletedAt)))
      .limit(1)

    if (emailOwner) {
      return NextResponse.json(
        { error: 'Email tersebut sudah digunakan akun lain.' },
        { status: 409 },
      )
    }

    const changeRequest = await createEmailChangeRequest(account.id, newEmail)

    try {
      await sendEmailChangeVerificationEmail(newEmail, changeRequest.token)
    } catch (error) {
      await cancelEmailChangeRequest(changeRequest.id)
      throw error
    }

    return NextResponse.json({
      ok: true,
      pendingEmail: changeRequest.newEmail,
      expiresAt: changeRequest.expiresAt.toISOString(),
      message:
        'Link konfirmasi sudah dikirim ke email baru. Email lama tetap aktif sampai konfirmasi berhasil.',
    })
  } catch (error) {
    if (error instanceof EmailChangeConflictError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 },
      )
    }

    console.error(
      'ACCOUNT_EMAIL_CHANGE_REQUEST_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Permintaan perubahan email belum dapat diproses. Coba lagi.' },
      { status: 500 },
    )
  }
}
