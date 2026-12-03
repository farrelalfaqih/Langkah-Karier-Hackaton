import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'

import { and, eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'

export const runtime = 'nodejs'

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ALLOWED_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const

const STORAGE_ROOT = '/var/lib/langkahkarier/storage/share-proofs'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json(
      { error: 'Silakan masuk terlebih dahulu.' },
      { status: 401 },
    )
  }

  const { analysisId } = await params

  const formData = await request.formData().catch(() => null)
  const proof = formData?.get('proof')

  if (!proof || !(proof instanceof File)) {
    return NextResponse.json(
      { error: 'Bukti share Instagram wajib diunggah.' },
      { status: 400 },
    )
  }

  if (proof.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'Ukuran bukti share maksimal 5 MB.' },
      { status: 413 },
    )
  }

  const extension =
    ALLOWED_TYPES[proof.type as keyof typeof ALLOWED_TYPES]

  if (!extension) {
    return NextResponse.json(
      { error: 'Format bukti share harus JPG atau PNG.' },
      { status: 400 },
    )
  }

  const [analysis] = await db
    .select({
      id: analyses.id,
      accessMethod: analyses.accessMethod,
      shareStatus: analyses.shareStatus,
      shareProofPath: analyses.shareProofPath,
      status: analyses.status,
    })
    .from(analyses)
    .where(
      and(
        eq(analyses.id, analysisId),
        eq(analyses.userId, user.id),
      ),
    )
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

  if (!['awaiting_share'].includes(analysis.status)) {
    return NextResponse.json(
      { error: 'Bukti share tidak dapat diubah pada status saat ini.' },
      { status: 409 },
    )
  }

  if (!['awaiting_proof', 'pending_review', 'rejected'].includes(analysis.shareStatus ?? '')) {
    return NextResponse.json(
      { error: 'Bukti share belum dapat diganti.' },
      { status: 409 },
    )
  }

  const proofPath = path.join(
    STORAGE_ROOT,
    user.id,
    analysisId,
    `proof-${Date.now()}-${randomUUID()}.${extension}`,
  )

  const buffer = Buffer.from(await proof.arrayBuffer())
  let fileWritten = false

  try {
    await mkdir(path.dirname(proofPath), {
      recursive: true,
    })

    await writeFile(proofPath, buffer, {
      flag: 'wx',
    })

    fileWritten = true

    const now = new Date()

    const updated = await db
      .update(analyses)
      .set({
        shareProofPath: proofPath,
        shareStatus: 'pending_review',
        shareSubmittedAt: now,
        shareReviewedAt: null,
        shareReviewedBy: null,
        shareRejectionReason: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(analyses.id, analysisId),
          eq(analyses.userId, user.id),
          eq(analyses.status, 'awaiting_share'),
          eq(analyses.accessMethod, 'share'),
        ),
      )
      .returning({ id: analyses.id })

    if (updated.length === 0) {
      throw new Error('ANALYSIS_STATE_CHANGED')
    }

    if (
      analysis.shareProofPath &&
      analysis.shareProofPath !== proofPath
    ) {
      try {
        await unlink(analysis.shareProofPath)
      } catch {
        // Bukti lama boleh sudah tidak ada.
      }
    }

    return NextResponse.json(
      { success: true },
      { status: 200 },
    )
  } catch (error) {
    if (fileWritten) {
      try {
        await unlink(proofPath)
      } catch {
        // Cleanup best-effort.
      }
    }

    if (
      error instanceof Error &&
      error.message === 'ANALYSIS_STATE_CHANGED'
    ) {
      return NextResponse.json(
        {
          error:
            'Status analisis berubah. Silakan muat ulang halaman.',
        },
        { status: 409 },
      )
    }

    console.error(
      '[share-proof] upload failed:',
      error,
    )

    return NextResponse.json(
      { error: 'Gagal menyimpan bukti share.' },
      { status: 503 },
    )
  }
}
