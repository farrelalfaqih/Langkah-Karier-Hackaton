import { randomUUID } from 'crypto'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { learningMedia } from '@/db/schema/learning'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { removeLearningImage, storeLearningImage } from '@/features/learning/image.storage'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  if (Number(request.headers.get('content-length') ?? 0) > 6 * 1024 * 1024) return NextResponse.json({ error: 'Gambar maksimal 5 MB.' }, { status: 413 })
  const form = await request.formData().catch(() => null)
  const file = form?.get('image')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Pilih gambar terlebih dahulu.' }, { status: 400 })
  const id = randomUUID()
  try {
    const saved = await storeLearningImage(id, file)
    await db.insert(learningMedia).values({ id, ...saved, createdBy: user.id })
    return NextResponse.json({ imageId: id, url: `/api/learning/images/${id}` }, { status: 201 })
  } catch (error) {
    await removeLearningImage(id)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gambar gagal diunggah.' }, { status: 400 })
  }
}
