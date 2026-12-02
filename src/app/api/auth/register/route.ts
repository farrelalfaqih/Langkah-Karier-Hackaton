import { NextResponse } from 'next/server'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import {
  createEmailVerificationToken,
} from '@/lib/auth/email-verification'
import {
  sendVerificationEmail,
} from '@/lib/email/resend'
import { consumeAuthRateLimit } from '@/features/auth/security/rate-limit-store'
import { verifyTurnstile } from '@/features/auth/security/turnstile'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const fullName =
      typeof body.name === 'string'
        ? body.name.trim()
        : ''

    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    const password =
      typeof body.password === 'string'
        ? body.password
        : ''

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: 'Nama minimal 2 karakter.' },
        { status: 400 },
      )
    }

    if (!email) {
      return NextResponse.json(
        { error: 'Email wajib diisi.' },
        { status: 400 },
      )
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password minimal 8 karakter.' },
        { status: 400 },
      )
    }

    const turnstile = await verifyTurnstile({
      request,
      token: body.turnstileToken,
      expectedAction: 'register',
    })
    if (!turnstile.ok) {
      return NextResponse.json(
        { code: turnstile.code, error: turnstile.error },
        { status: turnstile.status },
      )
    }

    const rateLimit = await consumeAuthRateLimit({
      request,
      operation: 'register',
    })
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          code: 'AUTH_RATE_LIMITED',
          error: 'Terlalu banyak percobaan pendaftaran. Tunggu beberapa saat lalu coba lagi.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        },
      )
    }

    const existing = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1)

    if (existing.length > 0) {
      const existingUser = existing[0]

      if (
        existingUser &&
        !existingUser.emailVerifiedAt &&
        existingUser.passwordHash &&
        await verifyPassword(password, existingUser.passwordHash)
      ) {
        const verificationToken =
          await createEmailVerificationToken(existingUser.id)

        try {
          await sendVerificationEmail(
            existingUser.email,
            verificationToken,
          )

          return NextResponse.json({
            ok: true,
            verificationRequired: true,
            emailSent: true,
            email: existingUser.email,
            message:
              'Akun Anda sudah terdaftar tetapi belum diverifikasi. Email verifikasi baru telah dikirim.',
          })
        } catch (emailError) {
          console.error(
            'AUTH_VERIFICATION_EMAIL_FAILED',
            emailError instanceof Error
              ? emailError.message
              : emailError,
          )

          return NextResponse.json({
            ok: true,
            verificationRequired: true,
            emailSent: false,
            email: existingUser.email,
            message:
              'Akun Anda sudah terdaftar tetapi email verifikasi belum berhasil dikirim. Silakan coba kirim ulang.',
          })
        }
      }

      if (existingUser && !existingUser.passwordHash) {
        return NextResponse.json(
          {
            code: 'GOOGLE_ACCOUNT_NO_PASSWORD',
            error:
              'Email ini terhubung ke akun Google. Silakan masuk dengan tombol "Masuk dengan Google", lalu setel password di halaman Profil jika ingin.',
          },
          { status: 409 },
        )
      }

      return NextResponse.json(
        {
          error:
            'Email sudah terdaftar. Silakan masuk atau gunakan lupa password.',
        },
        { status: 409 },
      )
    }

    const passwordHash = await hashPassword(password)

    const [user] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName,
      })
      .returning({
        id: users.id,
        email: users.email,
      })

    if (!user) {
      throw new Error('User tidak berhasil dibuat')
    }

    const verificationToken =
      await createEmailVerificationToken(user.id)

    let emailSent = true

    try {
      await sendVerificationEmail(
        user.email,
        verificationToken,
      )
    } catch (emailError) {
      emailSent = false
      console.error(
        'AUTH_VERIFICATION_EMAIL_FAILED',
        emailError instanceof Error ? emailError.message : emailError,
      )
    }

    return NextResponse.json(
      {
        ok: true,
        verificationRequired: true,
        emailSent,
        email: user.email,
        message:
          emailSent
            ? 'Akun berhasil dibuat. Silakan verifikasi email sebelum masuk.'
            : 'Akun berhasil dibuat, tetapi email verifikasi belum berhasil dikirim. Silakan coba kirim ulang.',
        user: {
          id: user.id,
          email: user.email,
        },
      },
      { status: 201 },
    )
  } catch (error) {
    console.error(
      'AUTH_REGISTER_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Terjadi kesalahan saat membuat akun.' },
      { status: 500 },
    )
  }
}
