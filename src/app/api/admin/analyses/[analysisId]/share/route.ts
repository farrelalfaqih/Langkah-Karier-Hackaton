import { and, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { requireAdminApi } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { processStoredAnalysis } from '@/features/analysis/services/analysis.service'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const user = auth.user

  const { analysisId } = await params
  if (!z.uuid().safeParse(analysisId).success) {
    return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })
  }

  const body = (await request.json().catch(() => null)) as {
    action?: string
    reason?: string
  } | null

  if (!body || !['approve', 'reject'].includes(body.action ?? '')) {
    return NextResponse.json(
      { error: 'Aksi tidak valid.' },
      { status: 400 },
    )
  }

  if (
    body.action === 'reject' &&
    (!body.reason || body.reason.trim().length < 3)
  ) {
    return NextResponse.json(
      { error: 'Alasan penolakan wajib diisi.' },
      { status: 400 },
    )
  }

  const [analysis] = await db
    .select({
      id: analyses.id,
      accessMethod: analyses.accessMethod,
      status: analyses.status,
      shareStatus: analyses.shareStatus,
      shareProofPath: analyses.shareProofPath,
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

  if (analysis.accessMethod !== 'share') {
    return NextResponse.json(
      { error: 'Analisis ini bukan jalur share Instagram.' },
      { status: 409 },
    )
  }

  if (analysis.status !== 'awaiting_share') {
    return NextResponse.json(
      { error: 'Analisis tidak sedang menunggu review share.' },
      { status: 409 },
    )
  }

  if (analysis.shareStatus !== 'pending_review') {
    return NextResponse.json(
      { error: 'Bukti share sudah diproses atau belum siap ditinjau.' },
      { status: 409 },
    )
  }

  if (!analysis.shareProofPath) {
    return NextResponse.json(
      { error: 'Bukti share tidak tersedia.' },
      { status: 404 },
    )
  }

  const now = new Date()

  if (body.action === 'reject') {
    const rejected = await db
      .update(analyses)
      .set({
        shareStatus: 'rejected',
        shareReviewedAt: now,
        shareReviewedBy: user.id,
        shareRejectionReason: body.reason!.trim(),
        updatedAt: now,
      })
      .where(
        and(
          eq(analyses.id, analysisId),
          eq(analyses.status, 'awaiting_share'),
          eq(analyses.shareStatus, 'pending_review'),
        ),
      )
      .returning({ id: analyses.id })

    if (rejected.length === 0) {
      return NextResponse.json(
        { error: 'Status share sudah berubah.' },
        { status: 409 },
      )
    }

    return NextResponse.json({
      success: true,
      status: 'rejected',
    })
  }

  const approved = await db
    .update(analyses)
    .set({
      shareStatus: 'approved',
      shareReviewedAt: now,
      shareReviewedBy: user.id,
      shareRejectionReason: null,
      shareApprovedAt: now,
      status: 'queued',
      errorMessage: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(analyses.id, analysisId),
        eq(analyses.status, 'awaiting_share'),
        eq(analyses.shareStatus, 'pending_review'),
      ),
    )
    .returning({ id: analyses.id })

  if (approved.length === 0) {
    return NextResponse.json(
      { error: 'Bukti share tidak dapat disetujui karena status sudah berubah.' },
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
      '[admin/share approve] analysis processing failed:',
      error,
    )

    return NextResponse.json({
      success: true,
      status: 'failed',
      warning:
        'Share sudah diverifikasi, tetapi proses AI gagal. Admin dapat mencoba ulang analisis.',
    })
  }
}
