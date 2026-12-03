const DEFAULT_STALE_ANALYSIS_MINUTES = 20
const MIN_STALE_ANALYSIS_MINUTES = 15
const MAX_STALE_ANALYSIS_MINUTES = 24 * 60

export function getStaleAnalysisMinutes(
  env: Record<string, string | undefined> = process.env,
) {
  const raw = env.ANALYSIS_STALE_AFTER_MINUTES?.trim()

  if (!raw) {
    return DEFAULT_STALE_ANALYSIS_MINUTES
  }

  if (!/^\d+$/.test(raw)) {
    return DEFAULT_STALE_ANALYSIS_MINUTES
  }

  const value = Number(raw)

  if (
    value < MIN_STALE_ANALYSIS_MINUTES ||
    value > MAX_STALE_ANALYSIS_MINUTES
  ) {
    return DEFAULT_STALE_ANALYSIS_MINUTES
  }

  return value
}

export function getStaleAnalysisCutoff(
  now = new Date(),
  minutes = getStaleAnalysisMinutes(),
) {
  return new Date(
    now.getTime() - minutes * 60_000,
  )
}

export function isStaleAnalysis(input: {
  status: string
  updatedAt: Date
  now?: Date
  minutes?: number
}) {
  if (!['queued', 'processing'].includes(input.status)) {
    return false
  }

  return input.updatedAt <= getStaleAnalysisCutoff(
    input.now,
    input.minutes,
  )
}
