import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { resumes, resumeVersions } from '@/db/schema/resumes'
import { getCurrentUser } from '@/features/auth/server'
import { consumeImportRateLimit } from '@/features/auth/security/rate-limit-store'
import { extractCVText } from '@/features/analysis/services/extraction.service'
import { CvConversionError, convertCvTextToResumeDraft } from '@/features/resume-builder/services/cv-import.service'
import { safeRecordActivity } from '@/features/todos/services/todo.service'

export const runtime = 'nodejs'
export const maxDuration = 120

const MAX_FILE_BYTES = 10 * 1024 * 1024
const DAILY_IMPORT_LIMIT = 3

export async function POST(request: NextRequest) {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const decision = await consumeImportRateLimit(user.id, DAILY_IMPORT_LIMIT)
  if (!decision.allowed) {
    return NextResponse.json(
      { error: `Batas impor CV hari ini (${DAILY_IMPORT_LIMIT}) sudah tercapai. Coba lagi besok.` },
      {
        status: 429,
        headers: decision.retryAfterSeconds
          ? { 'Retry-After': String(decision.retryAfterSeconds) }
          : undefined,
      },
    )
  }

  let file: File | null = null
  try {
    const form = await request.formData()
    const value = form.get('file')
    if (value instanceof File) file = value
  } catch {
    file = null
  }

  if (!file) {
    return NextResponse.json({ error: 'File PDF CV wajib diunggah.' }, { status: 400 })
  }

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    return NextResponse.json({ error: 'File harus berupa PDF.' }, { status: 400 })
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'Ukuran file maksimal 10 MB.' }, { status: 400 })
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const extraction = await extractCVText(buffer)
    const { draft, language } = await convertCvTextToResumeDraft({
      cvText: extraction.text,
      baseEmail: user.email,
    })

    const title = (file.name.replace(/\.pdf$/i, '').trim() || 'CV Impor').slice(0, 160)

    const resumeId = await db.transaction(async (tx) => {
      const [resume] = await tx
        .insert(resumes)
        .values({
          userId: user.id,
          title,
          templateKey: 'professional',
          editorStep: 3,
        })
        .returning({ id: resumes.id })

      await tx.insert(resumeVersions).values({
        resumeId: resume.id,
        versionNumber: 1,
        sourceType: 'builder_draft',
        schemaVersion: 1,
        content: draft,
      })

      return resume.id
    })

    // Penghitung harian dicatat oleh consumeImportRateLimit (tabel DB).
    await safeRecordActivity(user.id, 'resume', new Date(), db, { sourceId: resumeId })

    return NextResponse.json({ resumeId, language }, { status: 201 })
  } catch (error) {
    if (error instanceof CvConversionError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    console.error('[resume-builder/import-cv] failed:', error instanceof Error ? error.message : error)
    return NextResponse.json(
      { error: 'Impor CV belum berhasil. Periksa file kamu lalu coba lagi.' },
      { status: 503 },
    )
  }
}
