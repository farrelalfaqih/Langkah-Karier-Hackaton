import { eq, lt, sql } from 'drizzle-orm'

import type { db as appDb } from '@/db'
import { rateLimitWindows } from '@/db/schema/auth'
import {
  authIpKey,
  loginFailureKey,
  type RateLimitDecision,
} from './rate-limit'

export type RateLimitDbClient = typeof appDb

async function getDb(client?: RateLimitDbClient): Promise<RateLimitDbClient> {
  if (client) return client
  const mod = await import('@/db')
  return mod.db
}

/**
 * Window rate limiter berbasis DB (satu upsert per pemeriksaan):
 * - bertahan antar deploy dan antar instance;
 * - gagal-terbuka (fail-open) bila DB bermasalah, supaya proteksi tidak
 *   pernah menghalangi pengguna saat gangguan infrastruktur.
 * Baris kedaluwarsa dibersihkan probabilistik (1% per pemeriksaan).
 */
export async function consumeWindowRateLimitWithClient(
  client: RateLimitDbClient | undefined,
  params: {
    key: string
    limit: number
    windowMs: number
    now?: Date
  },
): Promise<RateLimitDecision> {
  try {
    const activeDb = await getDb(client)
    maybeSweepExpiredWindows(activeDb)

    const nowDate = params.now ?? new Date()
    const resetAt = new Date(nowDate.getTime() + params.windowMs)
    // Raw sql template TIDAK mem-serialisasi Date dengan benar (terkirim
    // sebagai "Wed Oct 28 ...", tidak bisa diparse Postgres) — kirim ISO.
    const resetAtIso = resetAt.toISOString()

    const [row] = await activeDb
      .insert(rateLimitWindows)
      .values({ key: params.key, count: 1, resetAt })
      .onConflictDoUpdate({
        target: rateLimitWindows.key,
        set: {
          count: sql`case when ${rateLimitWindows.resetAt} <= now() then 1 else ${rateLimitWindows.count} + 1 end`,
          resetAt: sql`case when ${rateLimitWindows.resetAt} <= now() then ${resetAtIso}::timestamptz else ${rateLimitWindows.resetAt} end`,
        },
      })
      .returning({
        count: rateLimitWindows.count,
        resetAt: rateLimitWindows.resetAt,
      })

    // Tanpa baris balikan = keadaan tak terduga; jangan blokir pengguna.
    if (!row) return { allowed: true }

    const windowStillActive = row.resetAt.getTime() > nowDate.getTime()
    if (windowStillActive && row.count > params.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((row.resetAt.getTime() - nowDate.getTime()) / 1000),
        ),
      }
    }

    return { allowed: true }
  } catch (error) {
    console.error(
      '[rate-limit-store] consume failed (fail-open):',
      error instanceof Error ? error.message : error,
    )
    return { allowed: true }
  }
}

export async function consumeWindowRateLimit(params: {
  key: string
  limit: number
  windowMs: number
}): Promise<RateLimitDecision> {
  return consumeWindowRateLimitWithClient(undefined, params)
}

/** Batas IP untuk login (20/10 menit) dan register (5/jam). */
export async function consumeAuthRateLimit(params: {
  request: Request
  operation: 'login' | 'register'
}): Promise<RateLimitDecision> {
  const key = authIpKey(params.request, params.operation)
  const { limit, windowMs } = params.operation === 'register'
    ? { limit: 5, windowMs: 60 * 60 * 1000 }
    : { limit: 20, windowMs: 10 * 60 * 1000 }

  return consumeWindowRateLimit({ key, limit, windowMs })
}

/** Batas percobaan password gagal per akun (5/10 menit). */
export function consumeLoginFailureRateLimit(email: string): Promise<RateLimitDecision> {
  return consumeWindowRateLimit({
    key: loginFailureKey(email),
    limit: 5,
    windowMs: 10 * 60 * 1000,
  })
}

/** Hapus penghitung gagal untuk akun — dipanggil setelah login sukses. */
export function clearLoginFailureRateLimit(email: string): void {
  void getDb()
    .then((activeDb) =>
      activeDb
        .delete(rateLimitWindows)
        .where(eq(rateLimitWindows.key, loginFailureKey(email))),
    )
    .catch((error) => {
      console.error(
        '[rate-limit-store] clear failed:',
        error instanceof Error ? error.message : error,
      )
    })
}

/** Batas impor CV per user (dipanggil dengan limit harian dari route). */
export function consumeImportRateLimit(
  userId: string,
  limit: number,
): Promise<RateLimitDecision> {
  return consumeWindowRateLimit({
    key: `cv-import:${userId}`,
    limit,
    windowMs: 24 * 60 * 60 * 1000,
  })
}

function maybeSweepExpiredWindows(activeDb: RateLimitDbClient) {
  if (Math.random() >= 0.01) return
  void activeDb
    .delete(rateLimitWindows)
    .where(lt(rateLimitWindows.resetAt, new Date()))
    .catch((error) => {
      console.error(
        '[rate-limit-store] sweep failed:',
        error instanceof Error ? error.message : error,
      )
    })
}
