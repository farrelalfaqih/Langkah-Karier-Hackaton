import { NextResponse } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { createPasswordResetToken } from '@/lib/auth/password-reset'
import { sendPasswordResetEmail } from '@/lib/email/resend'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    if (!email) {
      return NextResponse.json(
        {
          error: 'Email wajib diisi.',
        },
        { status: 400 },
      )
    }

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1)

    if (user) {
      const token = await createPasswordResetToken(user.id)

      await sendPasswordResetEmail(user.email, token)
    }

    return NextResponse.json({
      ok: true,
      message:
        'Jika email terdaftar, instruksi reset password akan dikirim.',
    })
  } catch (error) {
    console.error(
      'AUTH_FORGOT_PASSWORD_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      {
        error: 'Terjadi kesalahan saat memproses permintaan.',
      },
      { status: 500 },
    )
  }
}
