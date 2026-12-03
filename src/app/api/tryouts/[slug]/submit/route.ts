import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { consumeTryoutSubmitRateLimit } from '@/features/tryouts/attempt-rate-limit'
import { completeTryoutAttempt, TryoutAttemptError } from '@/features/tryouts/attempt.service'
import { TryoutSubmissionSchema } from '@/features/tryouts/schema'
import { parseJsonBody } from '@/lib/http/parse-json'

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk untuk mengerjakan tryout.' }, { status: 401 })
  const decision = await consumeTryoutSubmitRateLimit(user.id)
  if (!decision.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan submit tryout. Tunggu beberapa saat lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(decision.retryAfterSeconds) } },
    )
  }
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > 256 * 1024) return NextResponse.json({ error: 'Jawaban terlalu besar.' }, { status: 413 })
  const parsed = await parseJsonBody(request, TryoutSubmissionSchema, 'Format jawaban tidak valid.')
  if (!parsed.ok) return parsed.response
  const { slug } = await context.params
  try {
    if (!parsed.data.attemptId) return NextResponse.json({ error: 'Sesi tryout tidak ditemukan.' }, { status: 400 })
    const attempt = await completeTryoutAttempt(user.id, slug, { attemptId: parsed.data.attemptId, answers: parsed.data.answers })
    return NextResponse.json({ result: attempt.result, attempt })
  } catch (error) {
    if (error instanceof TryoutAttemptError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.code === 'ACCESS_REQUIRED' ? 403 : 422 })
    }
    console.error('[tryout] scoring failed', error)
    return NextResponse.json({ error: 'Jawaban belum dapat dinilai. Silakan coba lagi.' }, { status: 500 })
  }
}
