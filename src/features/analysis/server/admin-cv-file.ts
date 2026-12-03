import { readFile } from 'fs/promises'

import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  CV_STORAGE_ROOT,
  formatWibDateTime,
  isSafeCvPath,
} from '@/features/analysis/lib/cv-storage'

export type AdminCvFileDbClient = typeof appDb

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CreateAdminCvFileHandlerDeps {
  getDb: () => Promise<AdminCvFileDbClient>
  getUser: () => Promise<{ id: string; email: string | null } | null>
  isAdminEmail: (email?: string | null) => boolean
  readPdf?: (filePath: string) => Promise<Buffer>
  storageRoot?: string
}

export function createAdminCvFileHandler(deps: CreateAdminCvFileHandlerDeps) {
  return async function GET(
    _request: Request,
    { params }: { params: Promise<{ analysisId: string }> },
  ) {
    const user = await deps.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Silakan login.' },
        { status: 401 },
      )
    }

    if (!deps.isAdminEmail(user.email)) {
      return NextResponse.json(
        { error: 'Akses ditolak.' },
        { status: 403 },
      )
    }

    const { analysisId } = await params
    if (!UUID_RE.test(analysisId)) {
      return NextResponse.json(
        { error: 'Analisis tidak ditemukan.' },
        { status: 404 },
      )
    }

    const db = await deps.getDb()
    const [analysis] = await db
      .select({
        id: analyses.id,
        cvStoragePath: analyses.cvStoragePath,
        cvFilename: analyses.cvFilename,
        cvFilePurgedAt: analyses.cvFilePurgedAt,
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
      if (analysis.cvFilePurgedAt) {
        return NextResponse.json(
          {
            error: `File CV sudah dihapus sesuai kebijakan retensi pada ${formatWibDateTime(analysis.cvFilePurgedAt)}.`,
          },
          { status: 410 },
        )
      }

      return NextResponse.json(
        { error: 'File CV tidak tersedia atau sudah dihapus.' },
        { status: 404 },
      )
    }

    if (!isSafeCvPath(analysis.cvStoragePath, deps.storageRoot ?? CV_STORAGE_ROOT)) {
      console.error(
        '[admin/files/cv] invalid storage path:',
        analysis.id,
      )

      return NextResponse.json(
        { error: 'Lokasi file CV tidak valid.' },
        { status: 500 },
      )
    }

    try {
      const buffer = await (deps.readPdf ?? readFile)(analysis.cvStoragePath)

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Length': String(buffer.length),
          'Content-Disposition': `inline; filename="${encodeURIComponent(
            analysis.cvFilename || 'cv.pdf',
          )}"`,
          'Cache-Control': 'private, no-store',
        },
      })
    } catch (error) {
      console.error(
        '[admin/files/cv] read failed:',
        error,
      )

      return NextResponse.json(
        { error: 'File CV tidak dapat dibaca.' },
        { status: 404 },
      )
    }
  }
}
