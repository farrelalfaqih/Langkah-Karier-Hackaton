import crypto from 'node:crypto'

import { z } from 'zod'

/**
 * Google OAuth 2.0 (authorization code flow + PKCE) untuk Langkah Karier.
 *
 * Sengaja tidak memakai NextAuth: aplikasi sudah memiliki sistem session
 * sendiri (token opaque + tabel sessions). Alur Google cukup menghasilkan
 * session yang sama lewat createSession().
 *
 * Semua URL yang dikirim ke Google dibangun dari APP_URL/NEXT_PUBLIC_APP_URL,
 * BUKAN dari request.url — request.url bisa ter-resolve ke localhost ketika
 * aplikasi berjalan di balik proxy (pernah terjadi pada tautan verifikasi).
 */

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO_ENDPOINT = 'https://openidconnect.googleapis.com/v1/userinfo'

export const GOOGLE_OAUTH_STATE_COOKIE = 'lk_oauth_google'
export const GOOGLE_OAUTH_STATE_TTL_SECONDS = 600

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim()
    && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  )
}

function getGoogleOAuthAppUrl(): string {
  const candidates = [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]
  for (const candidate of candidates) {
    const value = candidate?.trim()
    if (!value) continue
    try {
      const parsed = new URL(value)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString().replace(/\/$/, '')
      }
    } catch {
      continue
    }
  }
  throw new Error('APP_URL atau NEXT_PUBLIC_APP_URL belum dikonfigurasi dengan URL yang valid.')
}

/** Harus persis sama dengan Authorized redirect URI di Google Cloud Console. */
export function getGoogleRedirectUri(): string {
  return `${getGoogleOAuthAppUrl()}/api/auth/google/callback`
}

/** Membangun URL aplikasi dari APP_URL/NEXT_PUBLIC_APP_URL agar redirect konsisten di balik proxy. */
export function buildGoogleAppUrl(path: string, fallbackRequestUrl?: string): URL {
  try {
    return new URL(path, `${getGoogleOAuthAppUrl()}/`)
  } catch {
    if (fallbackRequestUrl) {
      return new URL(path, fallbackRequestUrl)
    }
    throw new Error('APP_URL atau NEXT_PUBLIC_APP_URL belum dikonfigurasi dengan URL yang valid.')
  }
}

export function generateState(): string {
  return crypto.randomBytes(24).toString('base64url')
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(48).toString('base64url')
}

export function codeChallengeS256(verifier: string): string {
  return crypto.createHash('sha256').update(verifier, 'utf8').digest('base64url')
}

export function buildGoogleAuthorizationUrl(input: {
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT)
  url.searchParams.set('client_id', input.clientId)
  url.searchParams.set('redirect_uri', input.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('state', input.state)
  url.searchParams.set('code_challenge', input.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

export interface GoogleOauthFlow {
  state: string
  codeVerifier: string
  next: string
  createdAt: number
}

export function encodeGoogleOauthFlow(flow: GoogleOauthFlow): string {
  return Buffer.from(JSON.stringify(flow), 'utf8').toString('base64url')
}

/**
 * Memvalidasi cookie state terhadap `state` dari query Google. Mengembalikan
 * null untuk cookie yang tidak ada, rusak, state tidak cocok, atau kedaluwarsa.
 */
export function decodeGoogleOauthFlow(
  rawCookie: string | undefined,
  stateFromQuery: string | null,
): GoogleOauthFlow | null {
  if (!rawCookie || !stateFromQuery) return null
  try {
    const parsed = JSON.parse(
      Buffer.from(rawCookie, 'base64url').toString('utf8'),
    ) as Partial<GoogleOauthFlow>
    if (
      typeof parsed.state !== 'string'
      || typeof parsed.codeVerifier !== 'string'
      || typeof parsed.createdAt !== 'number'
      || !Number.isFinite(parsed.createdAt)
    ) return null
    if (parsed.state !== stateFromQuery) return null
    if (Date.now() - parsed.createdAt > GOOGLE_OAUTH_STATE_TTL_SECONDS * 1000) return null
    return {
      state: parsed.state,
      codeVerifier: parsed.codeVerifier,
      next: typeof parsed.next === 'string' ? parsed.next : '/dashboard',
      createdAt: parsed.createdAt,
    }
  } catch {
    return null
  }
}

const GoogleUserInfoSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().min(3).max(320).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/),
  email_verified: z.boolean().optional(),
  name: z.string().max(320).nullable().optional(),
  picture: z.string().max(2048).nullable().optional(),
})

export interface GoogleProfile {
  sub: string
  email: string
  name: string | null
  picture: string | null
}

export async function exchangeGoogleCode(input: {
  code: string
  codeVerifier: string
  redirectUri: string
}): Promise<GoogleProfile> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    throw new Error('GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET belum dikonfigurasi.')
  }

  const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      code: input.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: input.codeVerifier,
    }),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  })

  const tokenBody = await tokenResponse.json().catch(() => null) as
    | { access_token?: unknown; error?: unknown }
    | null

  if (!tokenResponse.ok || !tokenBody || typeof tokenBody.access_token !== 'string') {
    // Body error Google bisa memuat data sensitif; cukup statusnya yang dicatat.
    console.error('[google-oauth] token exchange rejected:', tokenResponse.status)
    throw new Error('Pertukaran token Google gagal.')
  }

  const userinfoResponse = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${tokenBody.access_token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  })

  const userinfoBody = await userinfoResponse.json().catch(() => null)
  if (!userinfoResponse.ok) {
    console.error('[google-oauth] userinfo rejected:', userinfoResponse.status)
    throw new Error('Profil Google belum dapat dibaca.')
  }

  const parsed = GoogleUserInfoSchema.safeParse(userinfoBody)
  if (!parsed.success) {
    throw new Error('Profil Google tidak lengkap.')
  }

  return {
    sub: parsed.data.sub,
    email: parsed.data.email.trim().toLowerCase(),
    name: parsed.data.name ?? null,
    picture: parsed.data.picture ?? null,
  }
}
