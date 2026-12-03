import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getCurrentUser } from '@/features/auth/server'
import { TryoutAccessError, unlockTryoutModule } from '@/features/tryouts/access.service'
import { consumeTryoutUnlockRateLimit } from '@/features/tryouts/attempt-rate-limit'

const unlockSchema = z.object({
  method: z.enum(['credit', 'langkah_go', 'automatic']).optional(),
})

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk untuk membuka modul.' }, { status: 401 })

  const decision = await consumeTryoutUnlockRateLimit(user.id)
  if (!decision.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan membuka modul. Tunggu beberapa saat lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(decision.retryAfterSeconds) } },
    )
  }

  let method: 'credit' | 'langkah_go' | 'automatic' = 'automatic'
  const rawText = await request.text().catch(() => '')
  if (rawText.trim().length > 0) {
    let rawJson: unknown
    try {
      rawJson = JSON.parse(rawText)
    } catch {
      return NextResponse.json({ error: 'Format body JSON tidak valid.' }, { status: 400 })
    }
    const parsed = unlockSchema.safeParse(rawJson)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Metode buka modul tidak valid.' }, { status: 400 })
    }
    method = parsed.data.method ?? 'automatic'
  }

  try {
    const { slug } = await context.params
    const result = await unlockTryoutModule(user.id, slug, method)
    return NextResponse.json({ access: result })
  } catch (error) {
    if (error instanceof TryoutAccessError) {
      const status = error.code === 'INSUFFICIENT_CREDITS'
        ? 402
        : error.code === 'MODULE_NOT_FOUND'
          ? 404
          : 403
      return NextResponse.json({ error: error.message, code: error.code }, { status })
    }
    console.error('[tryout] unlock failed', error)
    return NextResponse.json({ error: 'Modul belum dapat dibuka. Silakan coba lagi.' }, { status: 500 })
  }
}
