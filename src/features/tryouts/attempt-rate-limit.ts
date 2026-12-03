import { createFixedWindowLimiter, type RateLimitDecision } from '@/features/auth/security/rate-limit'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'

export const TRYOUT_AUTOSAVE_LIMIT = 30
export const TRYOUT_AUTOSAVE_WINDOW_MS = 60_000
export const TRYOUT_UNLOCK_LIMIT = 10
export const TRYOUT_SUBMIT_LIMIT = 10
export const TRYOUT_ACTION_LIMIT = 20
export const TRYOUT_CRITICAL_WINDOW_MS = 60_000

/**
 * Rate limiter autosave in-memory per userId memakai `createFixedWindowLimiter`.
 * Catatan: limiter ini berlaku per proses Node agar pengecekan autosave tidak
 * menambah query database saat simulasi ramai.
 */
export function createTryoutAutosaveLimiter(now?: () => number) {
  return createFixedWindowLimiter({
    limit: TRYOUT_AUTOSAVE_LIMIT,
    windowMs: TRYOUT_AUTOSAVE_WINDOW_MS,
    now,
  })
}

const defaultAutosaveLimiter = createTryoutAutosaveLimiter()

export function consumeTryoutAutosaveRateLimit(userId: string): RateLimitDecision {
  return defaultAutosaveLimiter.consume(`tryout-autosave:${userId}`)
}

export function consumeTryoutUnlockRateLimit(userId: string): Promise<RateLimitDecision> {
  return consumeWindowRateLimit({
    key: `tryout-unlock:${userId}`,
    limit: TRYOUT_UNLOCK_LIMIT,
    windowMs: TRYOUT_CRITICAL_WINDOW_MS,
  })
}

export function consumeTryoutSubmitRateLimit(userId: string): Promise<RateLimitDecision> {
  return consumeWindowRateLimit({
    key: `tryout-submit:${userId}`,
    limit: TRYOUT_SUBMIT_LIMIT,
    windowMs: TRYOUT_CRITICAL_WINDOW_MS,
  })
}

export function consumeTryoutActionRateLimit(userId: string): Promise<RateLimitDecision> {
  return consumeWindowRateLimit({
    key: `tryout-action:${userId}`,
    limit: TRYOUT_ACTION_LIMIT,
    windowMs: TRYOUT_CRITICAL_WINDOW_MS,
  })
}
