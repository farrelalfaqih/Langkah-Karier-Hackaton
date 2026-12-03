import { and, eq, isNull } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  AnalysisChangeError,
  softDeleteAnalysis,
} from '@/features/analysis/server/analysis-delete'
import { getCurrentUser } from '@/features/auth/server'

export const runtime = 'nodejs'

function validAnalysisId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })

  const { analysisId } = await params
  if (!validAnalysisId(analysisId)) return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })

  const [analysis] = await db.select({
    id: analyses.id,
    status: analyses.status,
    result: analyses.result,
    errorMessage: analyses.errorMessage,
    createdAt: analyses.createdAt,
    candidateName: analyses.candidateName,
    targetRole: analyses.targetRole,
    careerLevel: analyses.careerLevel,
    cvFilename: analyses.cvFilename,
  }).from(analyses).where(and(
    eq(analyses.id, analysisId),
    eq(analyses.userId, user.id),
    isNull(analyses.deletedAt),
  )).limit(1)

  if (!analysis) return NextResponse.json({ error: 'Analisis tidak ditemukan.' }, { status: 404 })

  return NextResponse.json({
    id: analysis.id,
    status: analysis.status,
    result: analysis.result,
    error_message: analysis.errorMessage,
    created_at: analysis.createdAt.toISOString(),
    candidate_name: analysis.candidateName,
    target_role: analysis.targetRole,
    career_level: analysis.careerLevel,
    cv_filename: analysis.cvFilename,
  })
}

export async function PATCH() {
  return NextResponse.json(
    { error: 'Metode analisis sekarang hanya menggunakan Kredit dan tidak dapat diganti.' },
    { status: 410 },
  )
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  const { analysisId } = await params
  if (!validAnalysisId(analysisId)) return NextResponse.json({ error: 'ID analisis tidak valid.' }, { status: 400 })

  try {
    await softDeleteAnalysis(analysisId, user.id, db)
    return NextResponse.json({ success: true, status: 'deleted' })
  } catch (error) {
    if (error instanceof AnalysisChangeError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[analysis delete] failed:', error)
    return NextResponse.json({ error: 'Analisis belum berhasil dihapus. Coba lagi.' }, { status: 503 })
  }
}
