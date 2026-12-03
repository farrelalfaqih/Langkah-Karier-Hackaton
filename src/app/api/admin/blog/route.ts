import { desc } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { blogArticles } from '@/db/schema/blog'
import { requireAdminApi } from '@/features/auth/server'
import { blogDatabaseErrorCode, isBlogFormTooLarge, isBuiltInBlogSlug, parseBlogArticleForm } from '@/features/blog/admin'
import { removeBlogCover, storeBlogCover } from '@/features/blog/services/blog-image.storage'

export const runtime = 'nodejs'

export async function GET() {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  try {
    const articles = await db.select().from(blogArticles).orderBy(desc(blogArticles.updatedAt)).limit(200)
    return NextResponse.json({ articles })
  } catch (error) {
    console.error('[admin/blog] list failed', error)
    return NextResponse.json({ error: 'Daftar artikel belum dapat dimuat.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  if (isBlogFormTooLarge(request)) return NextResponse.json({ error: 'Ukuran form artikel melebihi batas 6 MB.' }, { status: 413 })
  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form artikel tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseBlogArticleForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  if (isBuiltInBlogSlug(parsed.data.slug)) return NextResponse.json({ error: 'Slug tersebut sudah digunakan artikel bawaan.' }, { status: 409 })

  const cover = form.get('cover')
  let storedCover: Awaited<ReturnType<typeof storeBlogCover>> | null = null
  try {
    if (cover instanceof File && cover.size > 0) storedCover = await storeBlogCover(cover)
    const now = new Date()
    const [article] = await db.insert(blogArticles).values({
      ...parsed.data,
      authorId: auth.user.id,
      publishedAt: parsed.data.status === 'published' ? now : null,
      coverImagePath: storedCover?.path ?? null,
      coverImageMime: storedCover?.mime ?? null,
    }).returning()
    revalidatePath('/blog')
    if (article?.slug) revalidatePath(`/blog/${article.slug}`)
    return NextResponse.json({ article }, { status: 201 })
  } catch (error) {
    await removeBlogCover(storedCover?.path)
    if (blogDatabaseErrorCode(error) === '23505') return NextResponse.json({ error: 'Slug artikel sudah digunakan.' }, { status: 409 })
    const imageError = error instanceof Error && (error.message.startsWith('Gambar') || error.message.startsWith('Format'))
    const message = imageError
      ? error.message
      : 'Artikel gagal dibuat. Silakan coba lagi.'
    console.error('[admin/blog] create failed', error)
    return NextResponse.json({ error: message }, { status: imageError ? 400 : 500 })
  }
}
