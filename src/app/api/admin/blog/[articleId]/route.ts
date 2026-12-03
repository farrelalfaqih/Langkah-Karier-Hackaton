import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { blogArticles } from '@/db/schema/blog'
import { requireAdminApi } from '@/features/auth/server'
import { blogDatabaseErrorCode, isBlogFormTooLarge, isBuiltInBlogSlug, parseBlogArticleForm } from '@/features/blog/admin'
import { removeBlogCover, storeBlogCover } from '@/features/blog/services/blog-image.storage'

export const runtime = 'nodejs'

export async function PATCH(request: Request, context: { params: Promise<{ articleId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  if (isBlogFormTooLarge(request)) return NextResponse.json({ error: 'Ukuran form artikel melebihi batas 6 MB.' }, { status: 413 })
  const { articleId } = await context.params
  if (!z.uuid().safeParse(articleId).success) {
    return NextResponse.json({ error: 'ID artikel tidak valid.' }, { status: 400 })
  }
  const [existing] = await db.select().from(blogArticles).where(eq(blogArticles.id, articleId)).limit(1)
  if (!existing) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 })
  const form = await request.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: 'Form artikel tidak dapat dibaca.' }, { status: 400 })
  const parsed = parseBlogArticleForm(form)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  if (isBuiltInBlogSlug(parsed.data.slug)) return NextResponse.json({ error: 'Slug tersebut sudah digunakan artikel bawaan.' }, { status: 409 })

  const cover = form.get('cover')
  const removeCover = form.get('removeCover') === 'true'
  let storedCover: Awaited<ReturnType<typeof storeBlogCover>> | null = null
  try {
    if (cover instanceof File && cover.size > 0) storedCover = await storeBlogCover(cover)
    const nextImagePath = storedCover?.path ?? (removeCover ? null : existing.coverImagePath)
    const nextImageMime = storedCover?.mime ?? (removeCover ? null : existing.coverImageMime)
    const [article] = await db.update(blogArticles).set({
      ...parsed.data,
      publishedAt: parsed.data.status === 'published' ? (existing.publishedAt ?? new Date()) : null,
      coverImagePath: nextImagePath,
      coverImageMime: nextImageMime,
      updatedAt: new Date(),
    }).where(eq(blogArticles.id, articleId)).returning()
    if ((storedCover || removeCover) && existing.coverImagePath) await removeBlogCover(existing.coverImagePath)
    revalidatePath('/blog')
    if (article?.slug) revalidatePath(`/blog/${article.slug}`)
    if (existing.slug && existing.slug !== article?.slug) revalidatePath(`/blog/${existing.slug}`)
    return NextResponse.json({ article })
  } catch (error) {
    await removeBlogCover(storedCover?.path)
    if (blogDatabaseErrorCode(error) === '23505') return NextResponse.json({ error: 'Slug artikel sudah digunakan.' }, { status: 409 })
    const imageError = error instanceof Error && (error.message.startsWith('Gambar') || error.message.startsWith('Format'))
    const message = imageError
      ? error.message
      : 'Perubahan artikel gagal disimpan.'
    console.error('[admin/blog] update failed', error)
    return NextResponse.json({ error: message }, { status: imageError ? 400 : 500 })
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ articleId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { articleId } = await context.params
  if (!z.uuid().safeParse(articleId).success) {
    return NextResponse.json({ error: 'ID artikel tidak valid.' }, { status: 400 })
  }
  try {
    const [article] = await db.delete(blogArticles).where(eq(blogArticles.id, articleId)).returning({
      id: blogArticles.id,
      slug: blogArticles.slug,
      coverImagePath: blogArticles.coverImagePath,
    })
    if (!article) return NextResponse.json({ error: 'Artikel tidak ditemukan.' }, { status: 404 })
    await removeBlogCover(article.coverImagePath)
    revalidatePath('/blog')
    revalidatePath(`/blog/${article.slug}`)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[admin/blog] delete failed', error)
    return NextResponse.json({ error: 'Artikel gagal dihapus.' }, { status: 500 })
  }
}
