import { randomUUID } from 'node:crypto'

const TURNSTILE_VERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const MAX_TOKEN_LENGTH = 2048
const VERIFY_TIMEOUT_MS = 8_000

type Environment = Readonly<Record<string, string | undefined>>

type TurnstileResponse = {
  success?: boolean
  hostname?: string
  action?: string
  'error-codes'?: string[]
}

export type TurnstileVerificationResult =
  | { ok: true }
  | {
      ok: false
      status: 400 | 503
      code:
        | 'TURNSTILE_REQUIRED'
        | 'TURNSTILE_INVALID'
        | 'TURNSTILE_CONFIGURATION'
        | 'TURNSTILE_UNAVAILABLE'
      error: string
    }

export function getTurnstileClientConfig(
  env: Environment = process.env,
) {
  const enabled = env.TURNSTILE_ENABLED?.trim().toLowerCase() === 'true'
  const siteKey = env.TURNSTILE_SITE_KEY?.trim() || null

  return {
    enabled,
    siteKey: enabled ? siteKey : null,
  }
}

function expectedHostname(env: Environment): string | null {
  const configured = env.TURNSTILE_EXPECTED_HOSTNAME?.trim()
  if (configured) return configured.toLowerCase()

  const appUrl = env.APP_URL?.trim() || env.NEXT_PUBLIC_APP_URL?.trim()
  if (!appUrl) return null

  try {
    return new URL(appUrl).hostname.toLowerCase()
  } catch {
    return null
  }
}

function requestIp(request: Request): string | null {
  const cloudflareIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cloudflareIp) return cloudflareIp

  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp

  return request.headers
    .get('x-forwarded-for')
    ?.split(',')[0]
    ?.trim() || null
}

export async function verifyTurnstile(params: {
  request: Request
  token: unknown
  expectedAction: 'login' | 'register'
  env?: Environment
  fetcher?: typeof fetch
}): Promise<TurnstileVerificationResult> {
  const env = params.env ?? process.env

  if (env.TURNSTILE_ENABLED?.trim().toLowerCase() !== 'true') {
    return { ok: true }
  }

  const secret = env.TURNSTILE_SECRET_KEY?.trim()
  const siteKey = env.TURNSTILE_SITE_KEY?.trim()
  const hostname = expectedHostname(env)

  if (!secret || !siteKey || !hostname) {
    return {
      ok: false,
      status: 503,
      code: 'TURNSTILE_CONFIGURATION',
      error: 'Proteksi anti-bot belum dikonfigurasi dengan benar.',
    }
  }

  const token = typeof params.token === 'string' ? params.token.trim() : ''
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 400,
      code: 'TURNSTILE_REQUIRED',
      error: 'Selesaikan verifikasi keamanan terlebih dahulu.',
    }
  }

  const body = new URLSearchParams({
    secret,
    response: token,
    idempotency_key: randomUUID(),
  })
  const remoteIp = requestIp(params.request)
  if (remoteIp) body.set('remoteip', remoteIp)

  try {
    const response = await (params.fetcher ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      cache: 'no-store',
    })

    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        code: 'TURNSTILE_UNAVAILABLE',
        error: 'Verifikasi keamanan sedang tidak tersedia. Coba lagi sebentar.',
      }
    }

    const result = await response.json() as TurnstileResponse
    const matchesContext =
      result.success === true &&
      result.action === params.expectedAction &&
      result.hostname?.toLowerCase() === hostname

    if (!matchesContext) {
      return {
        ok: false,
        status: 400,
        code: 'TURNSTILE_INVALID',
        error: 'Verifikasi keamanan tidak valid atau sudah kedaluwarsa. Coba lagi.',
      }
    }

    return { ok: true }
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'TURNSTILE_UNAVAILABLE',
      error: 'Verifikasi keamanan sedang tidak tersedia. Coba lagi sebentar.',
    }
  }
}
