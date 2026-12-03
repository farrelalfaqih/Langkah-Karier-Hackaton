import { NextResponse } from 'next/server'

import { db } from '@/db'
import { trainingPrograms } from '@/db/schema/training'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { isTrainingFormTooLarge, parseTrainingForm } from '@/features/training/admin'
import { removeTrainingImage, storeTrainingImage } from '@/features/training/training-image.storage'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  if (isTrainingFormTooLarge(request)) return NextResponse.json({ error: 'Ukuran form melebihi batas 6 MB.' }, { status: 413 })
  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form pelatihan tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseTrainingForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const image = form.get('image')
  let storedImage: Awaited<ReturnType<typeof storeTrainingImage>> | null = null
  try {
    if (image instanceof File && image.size > 0) storedImage = await storeTrainingImage(image)
    const now = new Date()
    const [program] = await db.insert(trainingPrograms).values({
      ...parsed.data,
      imagePath: storedImage?.path ?? null,
      imageMime: storedImage?.mime ?? null,
      imageAlt: storedImage ? parsed.data.imageAlt || `Poster ${parsed.data.title}` : null,
      createdBy: user.id,
      publishedAt: parsed.data.status === 'published' ? now : null,
      updatedAt: now,
    }).returning({ id: trainingPrograms.id })
    return NextResponse.json({ program }, { status: 201 })
  } catch (error) {
    await removeTrainingImage(storedImage?.path)
    const message = error instanceof Error ? error.message : ''
    const clientError = message.startsWith('Gambar') || message.startsWith('Format')
      ? message
      : message.includes('training_programs_slug_unique')
        ? 'Slug sudah digunakan program lain.'
        : null
    console.error('[admin/training] create failed', error)
    return NextResponse.json({ error: clientError ?? 'Program gagal dibuat. Silakan coba lagi.' }, { status: clientError ? 400 : 500 })
  }
}
