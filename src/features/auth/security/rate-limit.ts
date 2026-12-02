import { createHash } from 'node:crypto'

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number }

type Bucket = {
  count: number
  resetAt: number
}

/**
 * Limiter in-memory — dipakai pengujian dan sebagai referensi semantik.
 * Jalur produksi memakai `rate-limit-store.ts` yang berbasis DB, supaya
 * limit bertahan antar deploy dan antar instance.
 */
export function createFixedWindowLimiter(options: {
  limit: number
  windowMs: number
  now?: () => number
}) {
  const buckets = new Map<string, Bucket>()

  // Tanpa pembersihan, Map tumbuh tanpa batas: IP yang hanya mampir sekali
  // tidak pernah terhapus karena bucket hanya diganti saat diakses lagi.
  // Sweep hanya aktif pada jam sistem nyata (bukan ketika `now` disuntik uji).
  if (!options.now) {
    const sweeper = setInterval(() => {
      const timestamp = Date.now()
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= timestamp) buckets.delete(key)
      }
    }, 10 * 60 * 1000) as unknown as { unref?: () => void }
    // Jangan tahan proses Node hidup hanya karena timer pembersih ini.
    sweeper.unref?.()
  }

  return {
    consume(key: string): RateLimitDecision {
      const timestamp = (options.now ?? Date.now)()
      const current = buckets.get(key)

      if (!current || current.resetAt <= timestamp) {
        buckets.set(key, {
          count: 1,
          resetAt: timestamp + options.windowMs,
        })
        return { allowed: true }
      }

      if (current.count >= options.limit) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((current.resetAt - timestamp) / 1000),
          ),
        }
      }

      current.count += 1
      return { allowed: true }
    },
    clear() {
      buckets.clear()
    },
    delete(key: string) {
      buckets.delete(key)
    },
  }
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function clientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip')?.trim()
    || request.headers.get('x-real-ip')?.trim()
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown'
}

/** Kunci window limiter berbasis IP untuk operasi login/register. */
export function authIpKey(request: Request, operation: 'login' | 'register'): string {
  return `${operation}-ip:${digest(clientIp(request))}`
}

/** Kunci window limiter percobaan password gagal per akun. */
export function loginFailureKey(email: string): string {
  return `login-fail:${digest(email)}`
}
