import { and, eq, isNull } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { getCurrentUser } from '@/features/auth/server'
import {
  cancelEmailChangeRequest,
  createEmailChangeRequest,
  EmailChangeConflictError,
  normalizeEmail,
} from '@/lib/auth/email-change'
import { verifyPassword } from '@/lib/auth/password'
import { sendEmailChangeVerificationEmail } from '@/lib/email/resend'

const requestSchema = z.object({
  newEmail: z.string().trim().email('Format email baru tidak valid.'),
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi.'),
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
    const parsed = requestSchema.safeParse(await request.json())

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
        { status: 400 },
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
