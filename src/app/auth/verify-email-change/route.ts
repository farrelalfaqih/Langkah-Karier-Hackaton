import { NextRequest, NextResponse } from 'next/server'

import { verifyEmailChangeToken } from '@/lib/auth/email-change'
import { SESSION_COOKIE_NAME } from '@/lib/auth/session'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')?.trim()

  if (!token) {
    return NextResponse.redirect(new URL(
      '/login?error=Link+perubahan+email+tidak+valid.+Email+lama+tetap+aktif.',
      request.url,
    ))
  }

  try {
    const result = await verifyEmailChangeToken(token)

    if (result.status === 'invalid') {
      return NextResponse.redirect(new URL(
        '/login?error=Link+perubahan+email+tidak+valid+atau+sudah+kedaluwarsa.+Email+lama+tetap+aktif.',
        request.url,
      ))
    }

    if (result.status === 'email_taken') {
      return NextResponse.redirect(new URL(
        '/login?error=Email+baru+sudah+digunakan+akun+lain.+Email+lama+tetap+aktif.',
        request.url,
      ))
    }

    const response = NextResponse.redirect(new URL(
      '/login?emailChanged=1',
      request.url,
    ))
    response.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    })
    return response
  } catch (error) {
    console.error(
      'ACCOUNT_EMAIL_CHANGE_VERIFY_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.redirect(new URL(
      '/login?error=Konfirmasi+email+gagal.+Email+lama+tetap+aktif.',
      request.url,
    ))
  }
}
