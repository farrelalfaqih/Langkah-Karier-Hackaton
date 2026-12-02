import { NextResponse } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import {
  createEmailVerificationToken,
} from '@/lib/auth/email-verification'
import { sendVerificationEmail } from '@/lib/email/resend'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    if (!email) {
      return NextResponse.json(
        { error: 'Email wajib diisi.' },
        { status: 400 },
      )
    }

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1)

    // Keep this response neutral so the endpoint cannot be used to enumerate
    // registered accounts.
    if (!user || user.emailVerifiedAt) {
      return NextResponse.json({
        ok: true,
        message:
          'Jika email belum diverifikasi, tautan baru akan dikirim. Jika sudah terverifikasi, silakan masuk.',
      })
    }

    const verificationToken =
      await createEmailVerificationToken(user.id)

    await sendVerificationEmail(user.email, verificationToken)

    return NextResponse.json({
      ok: true,
      message:
        'Email verifikasi baru telah dikirim. Periksa kotak masuk, folder spam, atau junk.',
    })
  } catch (error) {
    console.error(
      'AUTH_RESEND_VERIFICATION_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      {
        error:
          'Email verifikasi belum berhasil dikirim. Silakan coba lagi beberapa saat lagi.',
      },
      { status: 503 },
    )
  }
}
