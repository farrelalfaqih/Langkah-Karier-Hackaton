import { and, eq, inArray, isNull, ne } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { getAnalysisFailurePresentation } from '@/features/analysis/lib/error-presentation'
import { processStoredAnalysis } from '@/features/analysis/services/analysis.service'
import { BillingError, reserveCreditAnalysisRetry } from '@/features/wallet/services/wallet.service'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{
      analysisId: string
    }>
  },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json(
      {
        error:
          'Silakan masuk terlebih dahulu.',
      },
      {
        status: 401,
      },
    )
  }

  const { analysisId } = await params
  const body = await request.json().catch(() => null) as { idempotencyKey?: string } | null

  const [analysis] = await db
    .select({
      id: analyses.id,
      status: analyses.status,
      accessMethod: analyses.accessMethod,
      cvStoragePath: analyses.cvStoragePath,
      errorMessage: analyses.errorMessage,
      updatedAt: analyses.updatedAt,
    })
    .from(analyses)
    .where(
      and(
        eq(
          analyses.id,
          analysisId,
        ),
        eq(
          analyses.userId,
          user.id,
        ),
        isNull(analyses.deletedAt),
      ),
    )
    .limit(1)

  if (!analysis) {
    return NextResponse.json(
      {
        error:
          'Analisis tidak ditemukan.',
      },
      {
        status: 404,
      },
    )
  }

  if (analysis.status !== 'failed') {
    return NextResponse.json(
      {
        error:
          'Analisis ini tidak berada pada status yang dapat dicoba ulang.',
      },
      {
        status: 409,
      },
    )
  }

  const failure = getAnalysisFailurePresentation(analysis.errorMessage)
  if (failure.code === 'AI_CAPACITY_ERROR') {
    const cooldownMs = 60_000
    const remainingMs = cooldownMs - (Date.now() - analysis.updatedAt.getTime())

    if (remainingMs > 0) {
      const retryAfterSeconds = Math.ceil(remainingMs / 1000)
      return NextResponse.json(
        {
          error: `Layanan AI masih dalam masa tunggu. Coba lagi dalam ${retryAfterSeconds} detik.`,
          code: 'ANALYSIS_RETRY_COOLDOWN',
          retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfterSeconds),
          },
        },
      )
    }
  }

  if (!analysis.cvStoragePath) {
    return NextResponse.json({ error: 'File CV lama sudah tidak tersedia dan analisis tidak dapat diulang.' }, { status: 409 })
  }

  try {
    if (analysis.accessMethod === 'credit') {
      const idempotencyKey = body?.idempotencyKey
      if (!idempotencyKey || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
        return NextResponse.json({ error: 'Kunci permintaan analisis ulang tidak valid.' }, { status: 400 })
      }

      const [otherActiveAnalysis] = await db
        .select({ id: analyses.id })
        .from(analyses)
        .where(and(
          eq(analyses.userId, user.id),
          ne(analyses.id, analysis.id),
          inArray(analyses.status, [
            'awaiting_share',
            'queued',
            'processing',
          ]),
          isNull(analyses.deletedAt),
        ))
        .limit(1)

      if (otherActiveAnalysis) {
        return NextResponse.json(
          { error: 'Selesaikan atau batalkan proses analisis lain sebelum mencoba ulang data ini.' },
          { status: 409 },
        )
      }

      const [claimed] = await db.update(analyses).set({
        status: 'queued',
        errorMessage: null,
        updatedAt: new Date(),
      }).where(and(
        eq(analyses.id, analysis.id),
        eq(analyses.userId, user.id),
        eq(analyses.status, 'failed'),
        isNull(analyses.deletedAt),
      )).returning({ id: analyses.id })

      if (!claimed) {
        return NextResponse.json({ error: 'Analisis ini sedang diproses atau statusnya sudah berubah.' }, { status: 409 })
      }

      try {
        await reserveCreditAnalysisRetry({
          userId: user.id,
          analysisId: analysis.id,
          idempotencyKey: `analysis-retry:${analysis.id}:${idempotencyKey}`,
        })
      } catch (error) {
        await db.update(analyses).set({
          status: 'failed',
          errorMessage: analysis.errorMessage,
          updatedAt: new Date(),
        }).where(and(eq(analyses.id, analysis.id), eq(analyses.status, 'queued')))
        throw error
      }
    }

    await processStoredAnalysis(
      analysisId,
    )

    return NextResponse.json({
      success: true,
    })
  } catch (error) {
    if (error instanceof BillingError) {
      const status = error.code === 'INSUFFICIENT_ANALYSIS_CREDITS' ? 402 : 409
      return NextResponse.json({ error: error.message, code: error.code }, { status })
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Proses analisis gagal.',
      },
      {
        status: 502,
      },
    )
  }
}
