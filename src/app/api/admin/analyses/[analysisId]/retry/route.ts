import { and, eq, inArray } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { requireAdminApi } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { processStoredAnalysis } from '@/features/analysis/services/analysis.service'

const RETRY_RATE_LIMIT = 10
const RETRY_RATE_WINDOW_MS = 60_000

export const runtime = 'nodejs'
export const maxDuration = 120

const STUCK_MINUTES =
  Number.parseInt(
    process.env.ADMIN_STUCK_ANALYSIS_MINUTES ?? '5',
    10,
  ) || 5

function isStaleProcessing(updatedAt: Date | null) {
  if (!updatedAt) return true

  const updatedMs = updatedAt.getTime()

  if (!Number.isFinite(updatedMs)) return true

  return (
    Date.now() - updatedMs >=
    STUCK_MINUTES * 60_000
  )
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { analysisId } = await params
  if (!z.uuid().safeParse(analysisId).success) {
    return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })
  }

  const rateLimit = await consumeWindowRateLimit({
    key: `admin-analysis-retry:${auth.user.id}`,
    limit: RETRY_RATE_LIMIT,
    windowMs: RETRY_RATE_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan retry analisis. Tunggu sebentar lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  const [analysis] = await db
    .select({
      id: analyses.id,
      accessMethod: analyses.accessMethod,
      status: analyses.status,
      updatedAt: analyses.updatedAt,
      cvStoragePath: analyses.cvStoragePath,
      shareStatus: analyses.shareStatus,
    })
    .from(analyses)
    .where(eq(analyses.id, analysisId))
    .limit(1)

  if (!analysis) {
    return NextResponse.json(
      { error: 'Analisis tidak ditemukan.' },
      { status: 404 },
    )
  }

  if (!analysis.cvStoragePath) {
    return NextResponse.json(
      {
        error:
          'File CV tidak lagi tersedia untuk dicoba ulang.',
      },
      { status: 409 },
    )
  }

  if (analysis.status === 'completed') {
    return NextResponse.json(
      { error: 'Analisis ini sudah selesai.' },
      { status: 409 },
    )
  }

  if (
    ['awaiting_payment', 'waiting_verification'].includes(
      analysis.status,
    )
  ) {
    return NextResponse.json(
      {
        error:
          'Analisis belum memenuhi syarat untuk dijalankan ulang.',
      },
      { status: 409 },
    )
  }

  if (
    analysis.status === 'processing' &&
    !isStaleProcessing(analysis.updatedAt)
  ) {
    return NextResponse.json(
      {
        error: `Analisis masih berjalan. Opsi pemulihan admin tersedia setelah sekitar ${STUCK_MINUTES} menit tanpa update.`,
      },
      { status: 409 },
    )
  }

  if (analysis.accessMethod === 'credit') {
    return NextResponse.json(
      { error: 'Kredit dari proses gagal sudah dikembalikan. Pengguna dapat menekan Analisis Ulang agar reservasi kredit baru tetap dilakukan atas persetujuannya.' },
      { status: 409 },
    )
  }

  if (analysis.accessMethod !== 'share' || analysis.shareStatus !== 'approved') {
    return NextResponse.json(
      {
        error:
          'Hanya analisis share lama yang sudah disetujui yang dapat dipulihkan admin.',
      },
      { status: 409 },
    )
  }

  const [reset] = await db
    .update(analyses)
    .set({
      status: 'queued',
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(analyses.id, analysisId),
        inArray(analyses.status, [
          'failed',
          'queued',
          'processing',
        ]),
      ),
    )
    .returning({ id: analyses.id })

  if (!reset) {
    return NextResponse.json(
      {
        error:
          'Analisis tidak dapat disiapkan untuk retry karena status sudah berubah.',
      },
      { status: 409 },
    )
  }

  try {
    await processStoredAnalysis(analysisId)

    return NextResponse.json({
      success: true,
      status: 'completed',
    })
  } catch (error) {
    console.error(
      '[admin analysis retry] processing failed:',
      error,
    )

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Analisis belum berhasil setelah dicoba ulang.',
      },
      { status: 502 },
    )
  }
}
