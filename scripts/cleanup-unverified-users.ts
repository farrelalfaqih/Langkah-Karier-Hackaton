import {
  cleanupExpiredUnverifiedUsers,
  countExpiredUnverifiedUsers,
} from '../src/lib/auth/unverified-cleanup'
import { sql } from '../src/db'
import {
  getUnverifiedAccountRetentionDays,
} from '../src/lib/auth/unverified-retention'

async function main() {
  const dryRun = process.argv.includes('--dry-run')

  if (dryRun) {
    const count = await countExpiredUnverifiedUsers()
    console.info(
      JSON.stringify({
        mode: 'dry-run',
        expiredUnverifiedAccounts: count,
        retentionDays: getUnverifiedAccountRetentionDays(),
      }),
    )
    return
  }

  const result = await cleanupExpiredUnverifiedUsers()

  console.info(
    JSON.stringify({
      mode: 'cleanup',
      deletedUnverifiedAccounts: result.deletedCount,
      retentionDays: result.retentionDays,
      cutoff: result.cutoff.toISOString(),
    }),
  )
}

main()
  .catch((error) => {
    console.error(
      'UNVERIFIED_ACCOUNT_CLEANUP_FAILED',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
  .finally(async () => {
    await sql.end()
  })
