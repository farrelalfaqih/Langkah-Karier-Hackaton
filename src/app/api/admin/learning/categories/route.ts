import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { learningCategories } from '@/db/schema/learning'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'

const categorySchema = z.object({ name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter.').max(80, 'Nama kategori maksimal 80 karakter.') })

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || !isAdminEmail(user.email)) return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 })
  const input = categorySchema.safeParse(await request.json().catch(() => null))
  if (!input.success) return NextResponse.json({ error: input.error.issues[0]?.message ?? 'Nama kategori tidak valid.' }, { status: 400 })
  const slug = input.data.name.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' dan ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!slug) return NextResponse.json({ error: 'Nama kategori harus memuat huruf atau angka.' }, { status: 400 })
  try {
    const [category] = await db.insert(learningCategories).values({ name: input.data.name, slug }).returning({ id: learningCategories.id, name: learningCategories.name, slug: learningCategories.slug })
    return NextResponse.json({ category }, { status: 201 })
  } catch (error) {
    const duplicate = error instanceof Error && (error.message.includes('learning_categories_slug_unique') || error.message.includes('23505'))
    return NextResponse.json({ error: duplicate ? 'Kategori ini sudah ada.' : 'Kategori gagal dibuat.' }, { status: duplicate ? 409 : 500 })
  }
}
