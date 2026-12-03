import { db, sql } from '@/db'
import {
  countArchivedResumesPastRetention,
  purgeArchivedResumes,
} from '../src/features/resume-builder/services/resume-purge.service'
import { getResumeArchiveRetentionDays } from '../src/features/resume-builder/lib/resume-archive-retention'

async function main() {
  const dryRun = process.argv.includes('--dry-run')

  if (dryRun) {
    const count = await countArchivedResumesPastRetention(db)
    console.info(
      JSON.stringify({
        mode: 'dry-run',
        archivedResumesPastRetention: count,
        retentionDays: getResumeArchiveRetentionDays(),
      }),
    )
    return
  }

  const result = await purgeArchivedResumes(db)

  console.info(
    JSON.stringify({
      mode: 'purge',
      permanentlyDeletedResumes: result.deletedCount,
      retentionDays: result.retentionDays,
      cutoff: result.cutoff.toISOString(),
      fileCleanup: result.fileCleanup,
    }),
  )
}

main()
  .catch((error) => {
    console.error(
      'RESUME_ARCHIVE_PURGE_FAILED',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
  .finally(async () => {
    await sql.end()
  })
