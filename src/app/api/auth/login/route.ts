import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import {
  createSession,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from '@/lib/auth/session'
import { verifyPassword } from '@/lib/auth/password'
import {
  clearLoginFailureRateLimit,
  consumeAuthRateLimit,
  consumeLoginFailureRateLimit,
} from '@/features/auth/security/rate-limit-store'
import { verifyTurnstile } from '@/features/auth/security/turnstile'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    const password =
      typeof body.password === 'string'
        ? body.password
        : ''

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email dan password wajib diisi.' },
        { status: 400 },
      )
    }

    const turnstile = await verifyTurnstile({
      request,
      token: body.turnstileToken,
      expectedAction: 'login',
    })
    if (!turnstile.ok) {
      return NextResponse.json(
        { code: turnstile.code, error: turnstile.error },
        { status: turnstile.status },
      )
    }

    const rateLimit = await consumeAuthRateLimit({
      request,
      operation: 'login',
    })
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          code: 'AUTH_RATE_LIMITED',
          error: 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        },
      )
    }

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
        deletedAt: users.deletedAt,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1)

    if (!user || user.deletedAt) {
      return NextResponse.json(
        {
          code: 'ACCOUNT_NOT_FOUND',
          error:
            'Akun dengan email tersebut belum terdaftar. Silakan buat akun terlebih dahulu.',
        },
        { status: 401 },
      )
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          code: 'EMAIL_NOT_VERIFIED',
          error:
            'Email belum diverifikasi. Silakan verifikasi melalui email yang kami kirim sebelum masuk.',
          email: user.email,
        },
        { status: 403 },
      )
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          code: 'GOOGLE_ACCOUNT_NO_PASSWORD',
          error:
            'Akun ini terhubung ke Google dan tidak memakai password. Silakan masuk dengan tombol "Masuk dengan Google".',
        },
        { status: 403 },
      )
    }

    const valid = await verifyPassword(
      password,
      user.passwordHash,
    )

    if (!valid) {
      const accountRateLimit = await consumeLoginFailureRateLimit(email)
      if (!accountRateLimit.allowed) {
        return NextResponse.json(
          {
            code: 'AUTH_RATE_LIMITED',
            error: 'Terlalu banyak percobaan password untuk akun ini. Tunggu beberapa saat lalu coba lagi.',
          },
          {
            status: 429,
            headers: {
              'Retry-After': String(accountRateLimit.retryAfterSeconds),
            },
          },
        )
      }

      return NextResponse.json(
        {
          code: 'INVALID_PASSWORD',
          error:
            'Password yang Anda masukkan salah. Silakan coba lagi atau gunakan lupa password.',
        },
        { status: 401 },
      )
    }

    clearLoginFailureRateLimit(email)

    const token = await createSession(user.id)

    const cookieStore = await cookies()

    cookieStore.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    })

    return NextResponse.json({
      ok: true,
    })
  } catch (error) {
    console.error(
      'AUTH_LOGIN_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Terjadi kesalahan saat login.' },
      { status: 500 },
    )
  }
}
