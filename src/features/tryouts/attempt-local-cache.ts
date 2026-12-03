export type LocalAttemptCache = {
  attemptId: string
  answers: Record<string, string>
  questionIndex: number
  updatedAt: number
  lastSyncedAt: number
}

export const LOCAL_ATTEMPT_CACHE_PREFIX = 'tryout:attempt:'
export const LOCAL_ATTEMPT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export function cacheKey(attemptId: string): string {
  return `${LOCAL_ATTEMPT_CACHE_PREFIX}${attemptId}`
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  for (const [key, item] of Object.entries(value)) {
    if (typeof key !== 'string' || typeof item !== 'string') return false
  }
  return true
}

export function readLocalAttempt(storage: Storage, attemptId: string): LocalAttemptCache | null {
  try {
    const raw = storage.getItem(cacheKey(attemptId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const record = parsed as Record<string, unknown>
    if (record.attemptId !== attemptId) return null
    if (!isStringRecord(record.answers)) return null
    if (typeof record.questionIndex !== 'number' || !Number.isFinite(record.questionIndex) || record.questionIndex < 0) return null
    if (typeof record.updatedAt !== 'number' || !Number.isFinite(record.updatedAt)) return null
    if (typeof record.lastSyncedAt !== 'number' || !Number.isFinite(record.lastSyncedAt)) return null
    return {
      attemptId,
      answers: { ...record.answers },
      questionIndex: record.questionIndex,
      updatedAt: record.updatedAt,
      lastSyncedAt: record.lastSyncedAt,
    }
  } catch {
    return null
  }
}

export function writeLocalAttempt(storage: Storage, value: LocalAttemptCache): void {
  try {
    storage.setItem(cacheKey(value.attemptId), JSON.stringify(value))
  } catch {
    // Abaikan kegagalan storage (kuota penuh, diblokir, atau mode privat)
  }
}

export function clearLocalAttempt(storage: Storage, attemptId: string): void {
  try {
    storage.removeItem(cacheKey(attemptId))
  } catch {
    // Abaikan kegagalan storage
  }
}

export function hasUnsyncedChanges(value: LocalAttemptCache): boolean {
  return value.updatedAt > value.lastSyncedAt
}

export function mergeOnResume(
  serverAnswers: Record<string, string>,
  local: LocalAttemptCache | null,
): { answers: Record<string, string>; needsSync: boolean } {
  if (local && hasUnsyncedChanges(local)) {
    return {
      answers: { ...serverAnswers, ...local.answers },
      needsSync: true,
    }
  }
  return {
    answers: { ...serverAnswers },
    needsSync: false,
  }
}

export function pruneStaleLocalAttempts(
  storage: Storage,
  now = Date.now(),
  maxAgeMs = LOCAL_ATTEMPT_MAX_AGE_MS,
): void {
  try {
    const keysToRemove: string[] = []
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (!key || !key.startsWith(LOCAL_ATTEMPT_CACHE_PREFIX)) continue
      try {
        const raw = storage.getItem(key)
        if (!raw) {
          keysToRemove.push(key)
          continue
        }
        const parsed = JSON.parse(raw) as { updatedAt?: unknown } | null
        if (!parsed || typeof parsed.updatedAt !== 'number' || !Number.isFinite(parsed.updatedAt) || now - parsed.updatedAt > maxAgeMs) {
          keysToRemove.push(key)
        }
      } catch {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key)
    }
  } catch {
    // Abaikan kegagalan storage
  }
}
