export const DEFAULT_RESUME_ARCHIVE_RETENTION_DAYS = 30
export const RESUME_ARCHIVE_RETENTION_ENV = 'RESUME_ARCHIVE_RETENTION_DAYS'

export function getResumeArchiveRetentionDays(
  rawValue?: string | null,
): number {
  const value = rawValue ?? process.env[RESUME_ARCHIVE_RETENTION_ENV]

  if (!value) return DEFAULT_RESUME_ARCHIVE_RETENTION_DAYS

  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
    throw new Error(
      `${RESUME_ARCHIVE_RETENTION_ENV} harus berupa bilangan bulat 1-365.`,
    )
  }

  return parsed
}

export function getResumeArchiveCutoff(now: Date, retentionDays: number) {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000)
}
