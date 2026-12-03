import postgres from 'postgres'

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured')

  const sql = postgres(databaseUrl, { max: 1 })

  try {
    const mismatches = await sql<{
      grant_id: string
      quantity: number
      stored_reserved: number
      actual_reserved: number
      stored_consumed: number
      actual_consumed: number
    }[]>`
      SELECT
        g.id AS grant_id,
        g.quantity,
        g.reserved_quantity AS stored_reserved,
        COALESCE(SUM(u.quantity) FILTER (WHERE u.status = 'reserved'), 0)::integer AS actual_reserved,
        g.consumed_quantity AS stored_consumed,
        COALESCE(SUM(u.quantity) FILTER (WHERE u.status = 'consumed'), 0)::integer AS actual_consumed
      FROM analysis_credit_grants g
      LEFT JOIN analysis_credit_usages u ON u.credit_grant_id = g.id
      GROUP BY g.id
      HAVING
        g.reserved_quantity <> COALESCE(SUM(u.quantity) FILTER (WHERE u.status = 'reserved'), 0)
        OR g.consumed_quantity <> COALESCE(SUM(u.quantity) FILTER (WHERE u.status = 'consumed'), 0)
        OR g.reserved_quantity + g.consumed_quantity > g.quantity
    `

    console.log(JSON.stringify({ ok: mismatches.length === 0, mismatches }, null, 2))
    if (mismatches.length > 0) process.exitCode = 1
  } finally {
    await sql.end()
  }
}

main().catch((error) => {
  console.error(
    'AUDIT_ANALYSIS_CREDITS_FAILED',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
})
