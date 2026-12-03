import { readFile } from 'fs/promises'
import path from 'path'

import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { requireAdminApi } from '@/features/auth/server'
import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'

const STORAGE_ROOT = '/var/lib/langkahkarier/storage/share-proofs'

function isSafeShareProofPath(filePath: string) {
  const resolved = path.resolve(filePath)
  const root = path.resolve(STORAGE_ROOT)

  return resolved !== root &&
    resolved.startsWith(`${root}${path.sep}`)
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { analysisId } = await params
  if (!z.uuid().safeParse(analysisId).success) {
    return NextResponse.json({ error: 'Bukti tidak ditemukan.' }, { status: 404 })
  }

  const [analysis] = await db
    .select({
      id: analyses.id,
      accessMethod: analyses.accessMethod,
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

  if (!analysis.shareProofPath) {
    return NextResponse.json(
      { error: 'Bukti share tidak tersedia.' },
      { status: 404 },
    )
  }

  if (!isSafeShareProofPath(analysis.shareProofPath)) {
    console.error(
      '[admin/files/share] invalid storage path:',
      analysis.id,
    )

    return NextResponse.json(
      { error: 'Lokasi bukti share tidak valid.' },
      { status: 500 },
    )
  }

  try {
    const buffer = await readFile(analysis.shareProofPath)

    const extension = path
      .extname(analysis.shareProofPath)
      .toLowerCase()

    const contentType =
      extension === '.png'
        ? 'image/png'
        : 'image/jpeg'

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.length),
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error(
      '[admin/files/share] read failed:',
      error,
    )

    return NextResponse.json(
      { error: 'Bukti share tidak dapat dibaca.' },
      { status: 404 },
    )
  }
}
