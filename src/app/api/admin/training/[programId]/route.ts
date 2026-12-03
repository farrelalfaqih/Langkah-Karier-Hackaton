import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { trainingPrograms } from '@/db/schema/training'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { isTrainingFormTooLarge, parseTrainingForm } from '@/features/training/admin'
import { removeTrainingImage, storeTrainingImage } from '@/features/training/training-image.storage'

export const runtime = 'nodejs'

async function authorize() {
  const user = await getCurrentUser()
  return user && isAdminEmail(user.email) ? user : null
}

export async function PATCH(request: Request, context: { params: Promise<{ programId: string }> }) {
  if (!await authorize()) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  if (isTrainingFormTooLarge(request)) return NextResponse.json({ error: 'Ukuran form melebihi batas 6 MB.' }, { status: 413 })
  const { programId } = await context.params
  if (!z.uuid().safeParse(programId).success) return NextResponse.json({ error: 'ID program tidak valid.' }, { status: 400 })
  const [existing] = await db.select().from(trainingPrograms).where(eq(trainingPrograms.id, programId)).limit(1)
  if (!existing) return NextResponse.json({ error: 'Program tidak ditemukan.' }, { status: 404 })

  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form pelatihan tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseTrainingForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const image = form.get('image')
  const removeImage = form.get('removeImage') === 'true'
  let storedImage: Awaited<ReturnType<typeof storeTrainingImage>> | null = null

  try {
    if (image instanceof File && image.size > 0) storedImage = await storeTrainingImage(image)
    const now = new Date()
    const nextImagePath = storedImage?.path ?? (removeImage ? null : existing.imagePath)
    const nextImageMime = storedImage?.mime ?? (removeImage ? null : existing.imageMime)
    const nextImageAlt = nextImagePath ? parsed.data.imageAlt || existing.imageAlt || `Poster ${parsed.data.title}` : null
    await db.update(trainingPrograms).set({
      ...parsed.data,
      imagePath: nextImagePath,
      imageMime: nextImageMime,
      imageAlt: nextImageAlt,
      publishedAt: parsed.data.status === 'published' ? existing.publishedAt ?? now : null,
      updatedAt: now,
    }).where(eq(trainingPrograms.id, programId))
    if ((storedImage || removeImage) && existing.imagePath) await removeTrainingImage(existing.imagePath)
    return NextResponse.json({ program: { id: programId } })
  } catch (error) {
    await removeTrainingImage(storedImage?.path)
    const message = error instanceof Error ? error.message : ''
    const clientError = message.startsWith('Gambar') || message.startsWith('Format')
      ? message
      : message.includes('training_programs_slug_unique')
        ? 'Slug sudah digunakan program lain.'
        : null
    console.error('[admin/training] update failed', error)
    return NextResponse.json({ error: clientError ?? 'Perubahan program gagal disimpan.' }, { status: clientError ? 400 : 500 })
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ programId: string }> }) {
  if (!await authorize()) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const { programId } = await context.params
  if (!z.uuid().safeParse(programId).success) return NextResponse.json({ error: 'ID program tidak valid.' }, { status: 400 })
  const [existing] = await db.select().from(trainingPrograms).where(eq(trainingPrograms.id, programId)).limit(1)
  if (!existing) return NextResponse.json({ error: 'Program tidak ditemukan.' }, { status: 404 })
  await db.delete(trainingPrograms).where(eq(trainingPrograms.id, programId))
  await removeTrainingImage(existing.imagePath)
  return NextResponse.json({ success: true })
}
