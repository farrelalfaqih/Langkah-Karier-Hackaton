export const DEFAULT_ANALYSIS_RETENTION_DAYS = 90
export const MIN_ANALYSIS_RETENTION_DAYS = 30
export const MAX_ANALYSIS_RETENTION_DAYS = 365

export const DEFAULT_ANALYSIS_FAILED_RETENTION_DAYS = 14
export const MIN_ANALYSIS_FAILED_RETENTION_DAYS = 1
export const MAX_ANALYSIS_FAILED_RETENTION_DAYS = 365

function parseRetentionDays(
  value: string | undefined,
  envName: string,
  min: number,
  max: number,
  fallback: number,
  options: { allowOff: true },
): number | null
function parseRetentionDays(
  value: string | undefined,
  envName: string,
  min: number,
  max: number,
  fallback: number,
  options?: { allowOff?: false },
): number
function parseRetentionDays(
  value: string | undefined,
  envName: string,
  min: number,
  max: number,
  fallback: number,
  options?: { allowOff?: boolean },
): number | null {
  const trimmed = value?.trim()
  if (!trimmed) {
    return fallback
  }

  if (options?.allowOff && trimmed.toLowerCase() === 'off') {
    return null
  }

  const parsed = Number(trimmed)

  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    if (options?.allowOff) {
      throw new Error(
        `${envName} harus berupa bilangan bulat ${min}–${max} atau 'off'.`,
      )
    }

    throw new Error(
      `${envName} harus berupa bilangan bulat antara ${min} dan ${max}.`,
    )
  }

  return parsed
}

/**
 * Retensi analisis SELESAI (anonymize + deleted_at). Nilai 'off' mengembalikan
 * null sehingga analisis selesai disimpan selama akun aktif dan tidak di-purge.
 */
export function getAnalysisRetentionDays(
  value = process.env.ANALYSIS_RETENTION_DAYS,
): number | null {
  return parseRetentionDays(
    value,
    'ANALYSIS_RETENTION_DAYS',
    MIN_ANALYSIS_RETENTION_DAYS,
    MAX_ANALYSIS_RETENTION_DAYS,
    DEFAULT_ANALYSIS_RETENTION_DAYS,
    { allowOff: true },
  )
}

/** Retensi analisis GAGAL — berisi teks CV di pipeline_state, dipurge lebih cepat. */
export function getAnalysisFailedRetentionDays(
  value = process.env.ANALYSIS_FAILED_RETENTION_DAYS,
): number {
  return parseRetentionDays(
    value,
    'ANALYSIS_FAILED_RETENTION_DAYS',
    MIN_ANALYSIS_FAILED_RETENTION_DAYS,
    MAX_ANALYSIS_FAILED_RETENTION_DAYS,
    DEFAULT_ANALYSIS_FAILED_RETENTION_DAYS,
  )
}

export function getAnalysisRetentionCutoff(
  now: Date,
  retentionDays: number,
): Date
export function getAnalysisRetentionCutoff(
  now: Date,
  retentionDays: null,
): null
export function getAnalysisRetentionCutoff(
  now?: Date,
  retentionDays?: number | null,
): Date | null
export function getAnalysisRetentionCutoff(
  now = new Date(),
  retentionDays: number | null = getAnalysisRetentionDays(),
): Date | null {
  if (retentionDays === null) {
    return null
  }

  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000)
}

export function getAnalysisFailedRetentionCutoff(
  now = new Date(),
  retentionDays = getAnalysisFailedRetentionDays(),
): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000)
}
