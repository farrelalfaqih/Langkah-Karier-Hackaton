import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import {
  consumeTryoutActionRateLimit,
  consumeTryoutAutosaveRateLimit,
} from '@/features/tryouts/attempt-rate-limit'
import {
  saveTryoutAttemptProgress,
  startOrResumeTryoutAttempt,
  transitionTryoutAttempt,
  TryoutAttemptError,
} from '@/features/tryouts/attempt.service'
import { TryoutAttemptProgressSchema, TryoutAttemptTransitionSchema } from '@/features/tryouts/schema'
import { parseJsonBody } from '@/lib/http/parse-json'

function errorResponse(error: unknown) {
  if (error instanceof TryoutAttemptError) {
    const status = error.code === 'EXAM_NOT_FOUND' || error.code === 'ATTEMPT_NOT_FOUND'
      ? 404
      : error.code === 'ACCESS_REQUIRED' || error.code === 'SIMULATION_NOT_OPEN'
        ? 403
        : error.code === 'ATTEMPT_LIMIT' || error.code === 'SIMULATION_ALREADY_TAKEN'
          ? 409
          : 422
    return NextResponse.json({ error: error.message, code: error.code }, { status })
  }
  console.error('[tryout] attempt failed', error)
  return NextResponse.json({ error: 'Sesi tryout belum dapat diproses. Silakan coba lagi.' }, { status: 500 })
}

function rateLimitResponse(retryAfterSeconds: number, message: string) {
  return NextResponse.json(
    { error: message },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  )
}

export async function POST(_: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk untuk mengerjakan tryout.' }, { status: 401 })
  const decision = await consumeTryoutActionRateLimit(user.id)
  if (!decision.allowed) {
    return rateLimitResponse(decision.retryAfterSeconds, 'Terlalu banyak permintaan sesi tryout. Coba lagi sebentar.')
  }
  try {
    const { slug } = await context.params
    return NextResponse.json({ attempt: await startOrResumeTryoutAttempt(user.id, slug) })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk untuk mengerjakan tryout.' }, { status: 401 })
  const decision = consumeTryoutAutosaveRateLimit(user.id)
  if (!decision.allowed) {
    return rateLimitResponse(decision.retryAfterSeconds, 'Terlalu banyak permintaan simpan otomatis. Coba lagi sebentar.')
  }
  const parsed = await parseJsonBody(request, TryoutAttemptProgressSchema, 'Progres tryout tidak valid.')
  if (!parsed.ok) return parsed.response
  try {
    const { slug } = await context.params
    return NextResponse.json(await saveTryoutAttemptProgress(user.id, slug, parsed.data))
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PUT(request: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk untuk mengerjakan tryout.' }, { status: 401 })
  const decision = await consumeTryoutActionRateLimit(user.id)
  if (!decision.allowed) {
    return rateLimitResponse(decision.retryAfterSeconds, 'Terlalu banyak permintaan perpindahan section. Coba lagi sebentar.')
  }
  const parsed = await parseJsonBody(request, TryoutAttemptTransitionSchema, 'Perpindahan section tidak valid.')
  if (!parsed.ok) return parsed.response
  try {
    const { slug } = await context.params
    return NextResponse.json({ attempt: await transitionTryoutAttempt(user.id, slug, parsed.data) })
  } catch (error) {
    return errorResponse(error)
  }
}
