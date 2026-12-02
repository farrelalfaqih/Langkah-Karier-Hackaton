import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { consumeAuthRateLimit } from '@/features/auth/security/rate-limit-store'
import { safeAuthNext } from '@/features/auth/utils/auth-navigation'
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  GOOGLE_OAUTH_STATE_TTL_SECONDS,
  buildGoogleAppUrl,
  buildGoogleAuthorizationUrl,
  codeChallengeS256,
  encodeGoogleOauthFlow,
  generateCodeVerifier,
  generateState,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
} from '@/lib/auth/google-oauth'

export const runtime = 'nodejs'

/** Memulai alur Google: buat state + PKCE, simpan di cookie, redirect ke Google. */
export async function GET(request: NextRequest) {
  const loginWithError = (message: string) =>
    NextResponse.redirect(
      buildGoogleAppUrl(`/login?error=${encodeURIComponent(message)}`, request.url),
    )

  try {
    if (!isGoogleOAuthConfigured()) {
      return loginWithError('Masuk dengan Google belum tersedia.')
    }

    const rateLimit = await consumeAuthRateLimit({
      request,
      operation: 'login',
    })
    if (!rateLimit.allowed) {
      return loginWithError(
        'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.',
      )
    }

    const next = safeAuthNext(request.nextUrl.searchParams.get('next'))

    // Sudah login? Tidak perlu alur Google lagi.
    const current = await getCurrentUser()
    if (current) {
      return NextResponse.redirect(buildGoogleAppUrl(next, request.url))
    }

    const state = generateState()
    const codeVerifier = generateCodeVerifier()
    const flowValue = encodeGoogleOauthFlow({
      state,
      codeVerifier,
      next,
      createdAt: Date.now(),
    })

    const response = NextResponse.redirect(
      buildGoogleAuthorizationUrl({
        clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
        redirectUri: getGoogleRedirectUri(),
        state,
        codeChallenge: codeChallengeS256(codeVerifier),
      }),
    )

    response.cookies.set({
      name: GOOGLE_OAUTH_STATE_COOKIE,
      value: flowValue,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: GOOGLE_OAUTH_STATE_TTL_SECONDS,
    })

    return response
  } catch (error) {
    console.error(
      'AUTH_GOOGLE_START_FAILED',
      error instanceof Error ? error.message : error,
    )
    return loginWithError('Masuk dengan Google belum dapat dimulai. Coba lagi.')
  }
}
