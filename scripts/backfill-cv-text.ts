import { runCvTextBackfill } from '../src/features/analysis/services/cv-text-backfill.service'

/**
 * Backfill sekali jalan untuk mengisi `analyses.cv_text` analisis lama dari
 * file PDF tersimpan dengan ekstraksi lokal (tanpa memanggil AI).
 *
 * Tanpa argumen skrip tidak menjalankan apa pun (cetak usage, exit 2).
 *   --dry-run : hitung kandidat tanpa membaca file atau menulis DB
 *   --apply   : ekstrak teks lokal dan simpan ke `analyses.cv_text`
 */
async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const apply = args.includes('--apply')
  const unknown = args.filter((arg) => arg !== '--dry-run' && arg !== '--apply')

  if (unknown.length > 0 || (dryRun && apply) || (!dryRun && !apply)) {
    console.error('GUNAKAN: tsx scripts/backfill-cv-text.ts --dry-run | --apply')
    console.error('Tanpa mode eksplisit, skrip tidak menjalankan apa pun.')
    process.exitCode = 2
    return
  }

  const { db, sql } = await import('@/db')
  try {
    const result = await runCvTextBackfill(dryRun ? 'dry-run' : 'apply', db)
    console.info(JSON.stringify(result))
  } finally {
    await sql.end()
  }
}

main().catch((error) => {
  console.error(
    'BACKFILL_CV_TEXT_FAILED',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
})
