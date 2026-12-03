import { purgeExpiredCvFiles } from '../src/features/analysis/services/cv-file-retention.service'

/**
 * Retensi file PDF CV untuk analisis yang sudah selesai dan teksnya aman di
 * `analyses.cv_text`. Urutan wajib: update DB dulu, baru unlink PDF.
 *
 * Tanpa argumen skrip tidak menjalankan apa pun (cetak usage, exit 2).
 *   --dry-run : laporan kandidat saja, tanpa menulis DB atau menghapus file
 *   --apply   : kosongkan cv_storage_path, isi cv_file_purged_at, lalu unlink PDF
 */
async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const apply = args.includes('--apply')
  const unknown = args.filter((arg) => arg !== '--dry-run' && arg !== '--apply')

  if (unknown.length > 0 || (dryRun && apply) || (!dryRun && !apply)) {
    console.error('GUNAKAN: tsx scripts/cleanup-cv-files.ts --dry-run | --apply')
    console.error('Tanpa mode eksplisit, skrip tidak menjalankan apa pun.')
    process.exitCode = 2
    return
  }

  const { db, sql } = await import('@/db')
  try {
    const result = await purgeExpiredCvFiles(dryRun ? 'dry-run' : 'apply', db, new Date())
    console.info(JSON.stringify(result))
  } finally {
    await sql.end()
  }
}

main().catch((error) => {
  console.error(
    'CV_FILE_RETENTION_FAILED',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
})
