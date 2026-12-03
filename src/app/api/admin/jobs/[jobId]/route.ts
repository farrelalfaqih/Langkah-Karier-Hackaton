import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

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
import { removeJobImage, storeJobImage } from '@/features/jobs/services/job-image.storage'

export const runtime = 'nodejs'

async function authorize() {
  const user = await getCurrentUser()
  return user && isAdminEmail(user.email) ? user : null
}

async function findManualJob(jobId: string) {
  const [result] = await db.select({
    id: jobs.id,
    payload: jobs.payload,
    descriptionImagePath: jobs.descriptionImagePath,
    descriptionImageMime: jobs.descriptionImageMime,
    descriptionImageAlt: jobs.descriptionImageAlt,
    revision: jobSources.revision,
  }).from(jobs).innerJoin(jobSources, eq(jobSources.jobId, jobs.id)).where(and(
    eq(jobs.id, jobId),
    eq(jobSources.provider, MANUAL_JOB_PROVIDER),
    eq(jobSources.namespace, MANUAL_JOB_NAMESPACE),
  )).limit(1)
  return result
}

export async function PATCH(request: Request, context: { params: Promise<{ jobId: string }> }) {
  if (!await authorize()) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  if (isManualJobFormTooLarge(request)) {
    return NextResponse.json({ error: 'Ukuran form lowongan melebihi batas 6 MB.' }, { status: 413 })
  }
  const { jobId } = await context.params
  if (!z.uuid().safeParse(jobId).success) return NextResponse.json({ error: 'ID lowongan tidak valid.' }, { status: 400 })
  const existing = await findManualJob(jobId)
  if (!existing) return NextResponse.json({ error: 'Lowongan manual tidak ditemukan.' }, { status: 404 })

  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form lowongan tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseManualJobForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const image = form.get('descriptionImage')
  const removeImage = form.get('removeDescriptionImage') === 'true'
  let storedImage: Awaited<ReturnType<typeof storeJobImage>> | null = null
  try {
    if (image instanceof File && image.size > 0) storedImage = await storeJobImage(image)
    const now = new Date()
    const generatedPayload = manualJobPayload(parsed.data, now)
    const payload = {
      ...generatedPayload,
      publishedAt: existing.payload.publishedAt ?? generatedPayload.publishedAt,
    }
    const nextImagePath = storedImage?.path ?? (removeImage ? null : existing.descriptionImagePath)
    const nextImageMime = storedImage?.mime ?? (removeImage ? null : existing.descriptionImageMime)
    const nextImageAlt = nextImagePath
      ? parsed.data.descriptionImageAlt || existing.descriptionImageAlt || `Ilustrasi lowongan ${parsed.data.title} di ${parsed.data.company}`
      : null

    await db.transaction(async (tx) => {
      await tx.update(jobs).set({
        title: payload.title,
        company: payload.company,
        countryCode: payload.countryCode,
        city: payload.city,
        employmentType: payload.employmentType,
        workMode: payload.workMode,
        careerLevel: payload.careerLevel,
        payload,
        descriptionImagePath: nextImagePath,
        descriptionImageMime: nextImageMime,
        descriptionImageAlt: nextImageAlt,
        updatedAt: now,
      }).where(eq(jobs.id, jobId))
      await tx.update(jobSources).set({
        status: parsed.data.status,
        revision: existing.revision + 1,
        lastVerifiedAt: now,
        sourceExpiresAt: parsed.data.expiresAt,
        expiresAt: parsed.data.expiresAt,
        updatedAt: now,
      }).where(eq(jobSources.jobId, jobId))
    })

    if ((storedImage || removeImage) && existing.descriptionImagePath) {
      await removeJobImage(existing.descriptionImagePath)
    }
    return NextResponse.json({ job: { id: jobId } })
  } catch (error) {
    await removeJobImage(storedImage?.path)
    const imageError = error instanceof Error && (error.message.startsWith('Gambar') || error.message.startsWith('Format'))
    console.error('[admin/jobs] update failed', error)
    return NextResponse.json({
      error: imageError ? error.message : 'Perubahan lowongan gagal disimpan.',
    }, { status: imageError ? 400 : 500 })
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  if (!await authorize()) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const { jobId } = await context.params
  if (!z.uuid().safeParse(jobId).success) return NextResponse.json({ error: 'ID lowongan tidak valid.' }, { status: 400 })
  const existing = await findManualJob(jobId)
  if (!existing) return NextResponse.json({ error: 'Lowongan manual tidak ditemukan.' }, { status: 404 })

  await db.delete(jobs).where(eq(jobs.id, jobId))
  await removeJobImage(existing.descriptionImagePath)
  return NextResponse.json({ success: true })
}

