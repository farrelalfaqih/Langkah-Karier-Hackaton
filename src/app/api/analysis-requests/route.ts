import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'

import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { after, NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { AnalysisFormDataSchema } from '@/features/analysis/schemas/input.schema'
import { processStoredAnalysis } from '@/features/analysis/services/analysis.service'
import { getCurrentUser } from '@/features/auth/server'
import { formatResumeContentForAnalysis } from '@/features/resume-builder/lib/analysis-text'
import { ResumeContentSchema } from '@/features/resume-builder/schemas/resume.schema'
import { BillingError, createCreditFundedAnalysis } from '@/features/wallet/services/wallet.service'

export const runtime = 'nodejs'
export const maxDuration = 120

const MAX_CV_SIZE = 5 * 1024 * 1024
const STORAGE_ROOT = '/var/lib/langkahkarier/storage'
const ACTIVE_ANALYSIS_STATUSES = ['queued', 'processing'] as const

function getClientIp(request: NextRequest) {
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return request.headers.get('x-forwarded-for')?.split(',').map((value) => value.trim()).filter(Boolean).at(-1) ?? null
}

async function removeFileSafe(filePath: string) {
  try { await unlink(filePath) } catch { /* File belum ada atau sudah dibersihkan. */ }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })

  const formData = await request.formData().catch(() => null)
  if (!formData) return NextResponse.json({ error: 'Request tidak valid.' }, { status: 400 })
  const cvFile = formData.get('cvFile')
  const uploadedFile = cvFile instanceof File ? cvFile : null
  const resumeId = formData.get('resumeId')
  const idempotencyKey = formData.get('idempotencyKey')
  if (typeof idempotencyKey !== 'string' || !/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
    return NextResponse.json({ error: 'Kunci permintaan analisis tidak valid.' }, { status: 400 })
  }
  const usesUploadedFile = uploadedFile !== null
  const usesSavedResume = typeof resumeId === 'string' && /^[0-9a-f-]{36}$/i.test(resumeId)
  if (usesUploadedFile === usesSavedResume) {
    return NextResponse.json({ error: 'Pilih satu sumber CV: unggah PDF atau CV dari CV Saya.' }, { status: 400 })
  }
  if (uploadedFile && uploadedFile.type !== 'application/pdf') return NextResponse.json({ error: 'File CV harus berformat PDF.' }, { status: 400 })
  if (uploadedFile && uploadedFile.size > MAX_CV_SIZE) return NextResponse.json({ error: 'Ukuran file CV maksimal 5 MB.' }, { status: 413 })

  const fields = AnalysisFormDataSchema.safeParse({
    targetRole: formData.get('targetRole'),
    careerLevel: formData.get('careerLevel'),
    jobDescription: formData.get('jobDescription') || undefined,
  })
  if (!fields.success) return NextResponse.json({ error: fields.error.issues[0]?.message ?? 'Input tidak valid.' }, { status: 400 })

  const [active] = await db.select({ id: analyses.id }).from(analyses).where(and(
    eq(analyses.userId, user.id),
    inArray(analyses.status, ACTIVE_ANALYSIS_STATUSES),
  )).orderBy(desc(analyses.createdAt)).limit(1)
  if (active) return NextResponse.json({ error: 'Kamu masih memiliki proses analisis yang aktif.', analysisId: active.id }, { status: 409 })

  const analysisId = randomUUID()
  let cvFilename: string
  let cvStoragePath: string | null = null
  let pipelineState: {
    version: 2
    stage: 'cv_parsed'
    parsedCvText: string
    savedAt: string
  } | null = null

  if (usesSavedResume) {
    const [resume] = await db
      .select({ id: resumes.id, title: resumes.title })
      .from(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, user.id), isNull(resumes.deletedAt)))
      .limit(1)
    if (!resume) return NextResponse.json({ error: 'CV pilihan tidak ditemukan.' }, { status: 404 })

    const [latest] = await db
      .select({ content: resumeVersions.content })
      .from(resumeVersions)
      .where(eq(resumeVersions.resumeId, resume.id))
      .orderBy(desc(resumeVersions.versionNumber))
      .limit(1)
    const parsed = ResumeContentSchema.safeParse(latest?.content)
    if (!parsed.success) return NextResponse.json({ error: 'Data CV pilihan belum dapat dibaca.' }, { status: 422 })

    const parsedCvText = formatResumeContentForAnalysis(parsed.data)
    if (parsedCvText.length < 100) {
      return NextResponse.json({ error: 'CV pilihan masih terlalu kosong. Lengkapi CV terlebih dahulu.' }, { status: 422 })
    }
    cvFilename = `${resume.title.trim() || 'CV Saya'}.pdf`
    pipelineState = { version: 2, stage: 'cv_parsed', parsedCvText, savedAt: new Date().toISOString() }
  } else {
    cvFilename = uploadedFile!.name
    cvStoragePath = path.join(STORAGE_ROOT, 'cv', user.id, analysisId, 'cv.pdf')
  }

  let written = false
  try {
    if (usesUploadedFile && cvStoragePath) {
      await mkdir(path.dirname(cvStoragePath), { recursive: true })
      await writeFile(cvStoragePath, Buffer.from(await uploadedFile!.arrayBuffer()), { flag: 'wx' })
      written = true
    }
    const result = await createCreditFundedAnalysis({
      userId: user.id,
      email: user.email,
      analysisId,
      idempotencyKey,
      ipAddress: getClientIp(request),
      targetRole: fields.data.targetRole,
      careerLevel: fields.data.careerLevel,
      jobDescription: fields.data.jobDescription ?? null,
      cvFilename,
      cvStoragePath,
      pipelineState,
    })
    if (result.reused) {
      if (cvStoragePath) await removeFileSafe(cvStoragePath)
      written = false
      return NextResponse.json({ analysisId: result.analysisId, accessMethod: 'credit' }, { status: 200 })
    }

    after(async () => {
      try { await processStoredAnalysis(analysisId) }
      catch (error) { console.error(`[analysis-requests] credit analysis ${analysisId} failed:`, error instanceof Error ? error.message : error) }
    })
    return NextResponse.json({ analysisId, accessMethod: 'credit' }, { status: 201 })
  } catch (error) {
    if (written && cvStoragePath) await removeFileSafe(cvStoragePath)
    if (error instanceof BillingError) {
      const status = error.code === 'INSUFFICIENT_ANALYSIS_CREDITS' ? 402 : 409
      return NextResponse.json({ error: error.message, code: error.code }, { status })
    }
    console.error('[analysis-requests] request failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Gagal membuat permintaan analisis. Coba lagi.' }, { status: 503 })
  }
}
