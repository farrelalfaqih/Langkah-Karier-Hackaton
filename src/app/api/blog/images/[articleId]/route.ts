import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { blogArticles } from '@/db/schema/blog'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { readBlogCover } from '@/features/blog/services/blog-image.storage'

export const runtime = 'nodejs'

export async function GET(_request: Request, context: { params: Promise<{ articleId: string }> }) {
  const { articleId } = await context.params
  if (!z.uuid().safeParse(articleId).success) {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }

  let article: {
    status: string
    coverImagePath: string | null
    coverImageMime: string | null
    updatedAt: Date
  } | undefined

  try {
    ;[article] = await db.select({
      status: blogArticles.status,
      coverImagePath: blogArticles.coverImagePath,
      coverImageMime: blogArticles.coverImageMime,
      updatedAt: blogArticles.updatedAt,
    }).from(blogArticles).where(eq(blogArticles.id, articleId)).limit(1)
  } catch (error) {
    console.error('BLOG_IMAGE_LOOKUP_FAILED', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }

  if (!article?.coverImagePath || !article.coverImageMime) {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
  if (article.status !== 'published') {
    const user = await getCurrentUser()
    if (!user || !isAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
    }
  }
  try {
    const data = await readBlogCover(article.coverImagePath)
    return new NextResponse(data, { headers: {
      'Content-Type': article.coverImageMime,
      'Cache-Control': article.status === 'published' ? 'public, max-age=3600, stale-while-revalidate=86400' : 'private, no-store',
      'Last-Modified': article.updatedAt.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return NextResponse.json({ error: 'Gambar tidak ditemukan.' }, { status: 404 })
  }
}
