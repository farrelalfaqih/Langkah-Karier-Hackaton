import path from 'path'

import { sql, type SQL } from 'drizzle-orm'

import { analyses } from '@/db/schema/analyses'

export const CV_STORAGE_ROOT = '/var/lib/langkahkarier/storage/cv'
export const CV_TEXT_MAX_CHARS = 60_000
export const DEFAULT_CV_FILE_RETENTION_DAYS = 7
export const MIN_CV_FILE_RETENTION_DAYS = 1
export const MAX_CV_FILE_RETENTION_DAYS = 90
export const CV_FILE_RETENTION_ENV = 'CV_FILE_RETENTION_DAYS'

/**
 * Memastikan path file PDF CV berada di dalam direktori storage CV.
 * Menolak path kosong, null-byte, traversal keluar root, atau root itu sendiri.
 */
export function isSafeCvPath(
  filePath: string,
  storageRoot: string = CV_STORAGE_ROOT,
): boolean {
  if (!filePath || !filePath.trim() || filePath.includes('\0')) {
    return false
  }

  const resolved = path.resolve(filePath)
  const root = path.resolve(storageRoot)

  if (process.platform === 'win32') {
    return resolved.toLowerCase().startsWith(`${root.toLowerCase()}${path.sep}`)
  }

  return resolved.startsWith(`${root}${path.sep}`)
}

/**
 * Membaca masa simpan file PDF CV (dalam hari) dari argumen atau env
 * `CV_FILE_RETENTION_DAYS`. Nilai kosong memakai default 7 hari; nilai di luar
 * bilangan bulat 1–90 melempar error eksplisit.
 */
export function getCvFileRetentionDays(rawValue?: string | null): number {
  const value = rawValue === undefined ? process.env[CV_FILE_RETENTION_ENV] : rawValue

  if (!value?.trim()) {
    return DEFAULT_CV_FILE_RETENTION_DAYS
  }

  const trimmed = value.trim()
  const parsed = /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN

  if (
    !Number.isInteger(parsed) ||
    parsed < MIN_CV_FILE_RETENTION_DAYS ||
    parsed > MAX_CV_FILE_RETENTION_DAYS
  ) {
    throw new Error(
      `${CV_FILE_RETENTION_ENV} harus berupa bilangan bulat ${MIN_CV_FILE_RETENTION_DAYS}-${MAX_CV_FILE_RETENTION_DAYS}.`,
    )
  }

  return parsed
}

export function getCvFileRetentionCutoff(
  now: Date = new Date(),
  retentionDays: number = getCvFileRetentionDays(),
): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000)
}

/**
 * Predikat SQL untuk analisis yang masih memiliki sumber teks CV
 * (`cv_text` tersimpan atau PDF fisik di `cv_storage_path`).
 */
export function analysisHasDraftSource(): SQL {
  return sql`(${analyses.cvText} IS NOT NULL OR ${analyses.cvStoragePath} IS NOT NULL)`
}

export function formatWibDateTime(date: Date): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)

  return `${formatted} WIB`
}
