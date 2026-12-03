import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'

import { db } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const hasAiKey = Boolean(
    process.env.AI_API_KEY?.trim() || process.env.SUMOPOD_API_KEY?.trim(),
  )

  try {
    await db.execute(sql`SELECT 1`)
    return NextResponse.json({
      status: hasAiKey ? 'ok' : 'degraded',
      database: 'connected',
      aiConfigured: hasAiKey,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    return NextResponse.json(
      {
        status: 'degraded',
        database: 'disconnected',
        aiConfigured: hasAiKey,
        error: error instanceof Error ? error.message : 'Database check failed',
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    )
  }
}
