import { readFile } from 'fs/promises'

import { and, desc, eq, isNull } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import type { db as appDb } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  analysisHasDraftSource,
  CV_STORAGE_ROOT,
  isSafeCvPath,
} from '@/features/analysis/lib/cv-storage'
import { extractCVText } from '@/features/analysis/services/extraction.service'
import {
  CV_TEXT_MIN_CHARS,
  CvConversionError,
  convertCvTextToResumeDraft,
} from '@/features/resume-builder/services/cv-import.service'

export type DraftFromAnalysisDbClient = typeof appDb

export const DRAFT_SOURCE_UNAVAILABLE_MESSAGE =
  'Teks CV untuk analisis ini sudah tidak tersedia. Buat CV baru atau impor PDF CV-mu langsung.'

const DraftRequestSchema = z.object({
  analysisId: z.string().uuid(),
})

export interface DraftFromAnalysisSourceRow {
  cvText: string | null
  pipelineState: unknown
  cvStoragePath: string | null
  cvFilePurgedAt: Date | null
}

export interface LoadDraftCvTextDeps {
  readPdf?: (filePath: string) => Promise<Buffer>
  extractPdfText?: typeof extractCVText
  storageRoot?: string
}

export async function loadDraftCvText(
  analysis: DraftFromAnalysisSourceRow,
  deps: LoadDraftCvTextDeps = {},
): Promise<string> {
  const storedCvText = analysis.cvText?.trim() ?? ''
  if (storedCvText.length >= CV_TEXT_MIN_CHARS) {
    return storedCvText
  }

  const pipelineState = analysis.pipelineState as { parsedCvText?: unknown } | null
  const parsedText =
    typeof pipelineState?.parsedCvText === 'string'
      ? pipelineState.parsedCvText.trim()
      : ''

  if (parsedText.length >= CV_TEXT_MIN_CHARS) {
    return parsedText
  }

  const storageRoot = deps.storageRoot ?? CV_STORAGE_ROOT
  if (!analysis.cvStoragePath || !isSafeCvPath(analysis.cvStoragePath, storageRoot)) {
    return ''
  }

  const buffer = await (deps.readPdf ?? readFile)(analysis.cvStoragePath)
  const extraction = await (deps.extractPdfText ?? extractCVText)(buffer)
  return extraction.text.trim()
}

export interface CreateDraftFromAnalysisDeps {
  getDb: () => Promise<DraftFromAnalysisDbClient>
  getUser: () => Promise<{ id: string; email: string | null } | null>
  convertDraft?: typeof convertCvTextToResumeDraft
  readPdf?: (filePath: string) => Promise<Buffer>
  extractPdfText?: typeof extractCVText
  storageRoot?: string
}

export function createDraftFromAnalysisHandler(deps: CreateDraftFromAnalysisDeps) {
  return async function POST(request: NextRequest) {
    const user = await deps.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const parsed = DraftRequestSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json({ error: 'Analisis tidak valid.' }, { status: 400 })
    }

    const db = await deps.getDb()
    const [analysis] = await db
      .select({
        id: analyses.id,
        candidateName: analyses.candidateName,
        targetRole: analyses.targetRole,
        careerLevel: analyses.careerLevel,
        jobDescription: analyses.jobDescription,
        cvFilename: analyses.cvFilename,
        cvStoragePath: analyses.cvStoragePath,
        cvText: analyses.cvText,
        cvFilePurgedAt: analyses.cvFilePurgedAt,
        pipelineState: analyses.pipelineState,
        status: analyses.status,
      })
      .from(analyses)
      .where(
        and(
          eq(analyses.id, parsed.data.analysisId),
          eq(analyses.userId, user.id),
          isNull(analyses.deletedAt),
          eq(analyses.status, 'completed'),
        ),
      )
      .limit(1)

    if (!analysis) {
      return NextResponse.json(
        { error: 'Analisis yang selesai tidak ditemukan untuk akunmu.' },
        { status: 404 },
      )
    }

    let cvText = ''
    try {
      cvText = await loadDraftCvText(analysis, {
        readPdf: deps.readPdf,
        extractPdfText: deps.extractPdfText,
        storageRoot: deps.storageRoot,
      })
    } catch (error) {
      console.error('[resume-builder/draft] CV text load failed:', error)
    }

    if (cvText.length < CV_TEXT_MIN_CHARS) {
      return NextResponse.json(
        { error: DRAFT_SOURCE_UNAVAILABLE_MESSAGE },
        { status: 422 },
      )
    }

    try {
      const { draft, language } = await (deps.convertDraft ?? convertCvTextToResumeDraft)({
        cvText,
        candidateName: analysis.candidateName,
        targetRole: analysis.targetRole,
        careerLevel: analysis.careerLevel,
        jobDescription: analysis.jobDescription,
        baseEmail: user.email,
      })

      return NextResponse.json({
        draft,
        source: {
          analysisId: analysis.id,
          cvFilename: analysis.cvFilename,
          language,
        },
      })
    } catch (error) {
      if (error instanceof CvConversionError) {
        return NextResponse.json({ error: error.message }, { status: error.status })
      }

      console.error(
        '[resume-builder/draft] failed:',
        error instanceof Error ? error.message : error,
      )
      return NextResponse.json(
        { error: 'Konversi CV menjadi draft belum berhasil. Coba lagi beberapa saat.' },
        { status: 503 },
      )
    }
  }
}

export async function listDraftEligibleAnalyses(
  userId: string,
  database: DraftFromAnalysisDbClient,
) {
  return database
    .select({
      id: analyses.id,
      targetRole: analyses.targetRole,
      careerLevel: analyses.careerLevel,
      createdAt: analyses.createdAt,
    })
    .from(analyses)
    .where(
      and(
        eq(analyses.userId, userId),
        eq(analyses.status, 'completed'),
        isNull(analyses.deletedAt),
        analysisHasDraftSource(),
      ),
    )
    .orderBy(desc(analyses.createdAt))
    .limit(5)
}
