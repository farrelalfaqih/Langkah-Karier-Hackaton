import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { jobs, jobSources } from '@/db/schema/jobs'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import {
  isManualJobFormTooLarge,
  MANUAL_JOB_NAMESPACE,
  MANUAL_JOB_PROVIDER,
  manualJobPayload,
  parseManualJobForm,
} from '@/features/jobs/admin'
import { jobKeyFor } from '@/features/jobs/contracts/ingest-v2'
import { removeJobImage, storeJobImage } from '@/features/jobs/services/job-image.storage'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  }
  if (isManualJobFormTooLarge(request)) {
    return NextResponse.json({ error: 'Ukuran form lowongan melebihi batas 6 MB.' }, { status: 413 })
  }

  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form lowongan tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseManualJobForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const image = form.get('descriptionImage')
  let storedImage: Awaited<ReturnType<typeof storeJobImage>> | null = null
  try {
    if (image instanceof File && image.size > 0) storedImage = await storeJobImage(image)
    const now = new Date()
    const jobId = randomUUID()
    const externalId = jobId
    const payload = manualJobPayload(parsed.data, now)
    const imageAlt = storedImage
      ? parsed.data.descriptionImageAlt || `Ilustrasi lowongan ${parsed.data.title} di ${parsed.data.company}`
      : null

    await db.transaction(async (tx) => {
      await tx.insert(jobs).values({
        id: jobId,
        title: payload.title,
        company: payload.company,
        countryCode: payload.countryCode,
        city: payload.city,
        employmentType: payload.employmentType,
        workMode: payload.workMode,
        careerLevel: payload.careerLevel,
        payload,
        descriptionImagePath: storedImage?.path ?? null,
        descriptionImageMime: storedImage?.mime ?? null,
        descriptionImageAlt: imageAlt,
        updatedAt: now,
      })
      await tx.insert(jobSources).values({
        jobKey: jobKeyFor(MANUAL_JOB_PROVIDER, MANUAL_JOB_NAMESPACE, externalId),
        jobId,
        provider: MANUAL_JOB_PROVIDER,
        namespace: MANUAL_JOB_NAMESPACE,
        externalId,
        status: parsed.data.status,
        revision: 1,
        lastVerifiedAt: now,
        sourceExpiresAt: parsed.data.expiresAt,
        expiresAt: parsed.data.expiresAt,
        policyVersion: 'manual-admin-v1',
        updatedAt: now,
      })
    })

    return NextResponse.json({ job: { id: jobId } }, { status: 201 })
  } catch (error) {
    await removeJobImage(storedImage?.path)
    const imageError = error instanceof Error && (error.message.startsWith('Gambar') || error.message.startsWith('Format'))
    console.error('[admin/jobs] create failed', error)
    return NextResponse.json({
      error: imageError ? error.message : 'Lowongan gagal dibuat. Silakan coba lagi.',
    }, { status: imageError ? 400 : 500 })
  }
}

