import { NextRequest, NextResponse } from 'next/server'

import {
  verifyEmailVerificationToken,
} from '@/lib/auth/email-verification'

function redirectToLogin(request: NextRequest, query: string) {
  return NextResponse.redirect(new URL(`/login?${query}`, request.url))
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')

  if (!token) {
    return redirectToLogin(request, 'error=Link+verifikasi+tidak+dikenali.')
  }

  try {
    const outcome = await verifyEmailVerificationToken(token)

    switch (outcome.status) {
      case 'verified':
        return redirectToLogin(request, 'verified=1')
      case 'already_verified':
        // Klik ulang atau pembukaan otomatis tautan yang sama. Akun sudah
        // terverifikasi, jadi ini sukses, bukan link kadaluarsa.
        return redirectToLogin(request, 'alreadyVerified=1')
      case 'used':
        return redirectToLogin(
          request,
          'error=Link+verifikasi+ini+sudah+pernah+digunakan.+Minta+email+verifikasi+baru.',
        )
      case 'expired':
        return redirectToLogin(
          request,
          'error=Link+verifikasi+sudah+kadaluarsa.+Minta+email+verifikasi+baru.',
        )
      case 'not_found':
      default:
        return redirectToLogin(request, 'error=Link+verifikasi+tidak+dikenali.')
    }
  } catch (error) {
    console.error(
      'AUTH_EMAIL_VERIFY_FAILED',
      error instanceof Error ? error.message : error,
    )

    return redirectToLogin(
      request,
      'error=Terjadi+kesalahan+saat+verifikasi+email.',
    )
  }
}
