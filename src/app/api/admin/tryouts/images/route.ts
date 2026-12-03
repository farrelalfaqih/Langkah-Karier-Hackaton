import { NextResponse } from 'next/server'

import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { storeTryoutImage } from '@/features/tryouts/tryout-image.storage'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > 6 * 1024 * 1024) return NextResponse.json({ error: 'Ukuran unggahan terlalu besar.' }, { status: 413 })
  const form = await request.formData().catch(() => null)
  const image = form?.get('image')
  if (!(image instanceof File)) return NextResponse.json({ error: 'Pilih file gambar terlebih dahulu.' }, { status: 400 })
  try {
    const stored = await storeTryoutImage(image)
    return NextResponse.json({ imageId: stored.imageId, url: `/api/tryouts/images/${stored.imageId}` }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gambar gagal diunggah.' }, { status: 400 })
  }
}

