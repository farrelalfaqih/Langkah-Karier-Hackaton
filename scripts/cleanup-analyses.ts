import { getAnalysisFailedRetentionDays, getAnalysisRetentionDays } from '../src/features/analysis/lib/analysis-retention'
import {
  countAnalysesPastRetention,
  purgeExpiredAnalyses,
} from '../src/features/analysis/services/analysis-purge.service'

/**
 * Retensi analisis (anonimisasi-in-place + unlink file).
 *
 * TANPA argumen skrip TIDAK menjalankan apa pun (cetak usage, exit 2) —
 * beda dari skrip purge lama, demi mencegah eksekusi tak sengaja.
 *   --dry-run  : laporan kandidat saja, tanpa menulis apa pun
 *   --apply    : eksekusi anonimisasi + unlink
 * Menjalankan kedua flag sekaligus = error.
 */
async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const apply = args.includes('--apply')
  const unknown = args.filter((arg) => arg !== '--dry-run' && arg !== '--apply')

  if (unknown.length > 0 || (dryRun && apply) || (!dryRun && !apply)) {
    console.error('GUNAKAN: tsx scripts/cleanup-analyses.ts --dry-run | --apply')
    console.error('Tanpa mode eksplisit, skrip tidak menjalankan apa pun.')
    process.exitCode = 2
    return
  }

  const retentionDays = getAnalysisRetentionDays()
  const failedRetentionDays = getAnalysisFailedRetentionDays()
  if (retentionDays !== null && failedRetentionDays >= retentionDays) {
    console.warn(
      'PERINGATAN: ANALYSIS_FAILED_RETENTION_DAYS >= ANALYSIS_RETENTION_DAYS — pertimbangkan menurunkan retensi gagal di bawah retensi selesai.',
    )
  }

  const { db, sql } = await import('@/db')

  try {
    if (dryRun) {
      const candidates = await countAnalysesPastRetention(new Date(), db)
      console.info(
        JSON.stringify({
          mode: 'dry-run',
          retentionDays,
          failedRetentionDays,
          candidatesPastRetention: candidates,
        }),
      )
      return
    }

    const result = await purgeExpiredAnalyses(new Date(), db)
    console.info(
      JSON.stringify({
        mode: 'apply',
        retentionDays,
        failedRetentionDays,
        completed: result.completed,
        failed: result.failed,
        files: result.files,
      }),
    )
  } finally {
    await sql.end()
  }
}

main().catch((error) => {
  console.error(
    'ANALYSIS_PURGE_FAILED',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
})
