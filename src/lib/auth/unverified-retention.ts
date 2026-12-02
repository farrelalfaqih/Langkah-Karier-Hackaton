export const DEFAULT_UNVERIFIED_ACCOUNT_RETENTION_DAYS = 7
export const MIN_UNVERIFIED_ACCOUNT_RETENTION_DAYS = 1
export const MAX_UNVERIFIED_ACCOUNT_RETENTION_DAYS = 365

export function getUnverifiedAccountRetentionDays(
  value = process.env.UNVERIFIED_ACCOUNT_RETENTION_DAYS,
): number {
  if (!value?.trim()) {
    return DEFAULT_UNVERIFIED_ACCOUNT_RETENTION_DAYS
  }

  const parsed = Number(value)

  if (
    !Number.isInteger(parsed) ||
    parsed < MIN_UNVERIFIED_ACCOUNT_RETENTION_DAYS ||
    parsed > MAX_UNVERIFIED_ACCOUNT_RETENTION_DAYS
  ) {
    throw new Error(
      `UNVERIFIED_ACCOUNT_RETENTION_DAYS harus berupa bilangan bulat antara ${MIN_UNVERIFIED_ACCOUNT_RETENTION_DAYS} dan ${MAX_UNVERIFIED_ACCOUNT_RETENTION_DAYS}.`,
    )
  }

  return parsed
}

export function getUnverifiedAccountCutoff(
  now = new Date(),
  retentionDays = getUnverifiedAccountRetentionDays(),
): Date {
  return new Date(
    now.getTime() - retentionDays * 24 * 60 * 60 * 1000,
  )
}
