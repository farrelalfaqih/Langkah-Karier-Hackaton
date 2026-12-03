export type StoredResumeAiPassStatus = 'active' | 'expired' | 'exhausted' | 'suspended'
export type ResumeAiPassMode = 'normal' | 'limited'

export function getJakartaDayWindow(now = new Date()) {
  const jakartaOffsetMs = 7 * 60 * 60 * 1000
  const shifted = new Date(now.getTime() + jakartaOffsetMs)
  const start = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - jakartaOffsetMs)
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) }
}

export function resolveResumeAiPassStatus(input: {
  storedStatus: StoredResumeAiPassStatus
  validUntil: Date
  generationCount: number
  maxGenerations: number
  now?: Date
}): StoredResumeAiPassStatus {
  const now = input.now ?? new Date()
  if (input.storedStatus === 'suspended') return 'suspended'
  if (input.validUntil.getTime() <= now.getTime() || input.storedStatus === 'expired') return 'expired'
  // `exhausted` merupakan status lama. Setelah kuota normal tercapai, paket
  // tetap aktif dalam mode terbatas sampai tanggal berakhir.
  return 'active'
}

export function resolveResumeAiPassMode(input: {
  generationCount: number
  maxGenerations: number
}): ResumeAiPassMode {
  return input.generationCount >= input.maxGenerations ? 'limited' : 'normal'
}

export function resolveResumeAiDailyLimit(input: {
  mode: ResumeAiPassMode
  normalDailyLimit: number
  limitedDailyLimit: number
}) {
  return input.mode === 'limited' ? input.limitedDailyLimit : input.normalDailyLimit
}
