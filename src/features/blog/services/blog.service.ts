import { cache } from 'react'
import { and, desc, eq } from 'drizzle-orm'

import { db } from '@/db'
import { blogArticles } from '@/db/schema/blog'
import { careerGuides } from '@/lib/content/career-guides'
import { estimateBlogReadTime, parseBlogContent, type PublicBlogArticle } from '../content'

export type RelatedBlogArticle = {
  slug: string
  title: string
  category: string
}

function dateValue(value: Date | null | undefined) {
  return (value ?? new Date()).toISOString()
}

function toPublicArticle(article: typeof blogArticles.$inferSelect): PublicBlogArticle {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    description: article.description,
    authorName: article.authorName,
    category: article.category,
    tags: article.tags,
    publishedAt: dateValue(article.publishedAt ?? article.createdAt),
    updatedAt: dateValue(article.updatedAt),
    readTime: estimateBlogReadTime(article.content),
    sections: parseBlogContent(article.content),
    coverImageUrl: article.coverImagePath ? `/api/blog/images/${article.id}` : undefined,
  }
}

export async function listPublishedBlogArticles(): Promise<PublicBlogArticle[]> {
  try {
    const stored = await db.select().from(blogArticles)
      .where(eq(blogArticles.status, 'published'))
      .orderBy(desc(blogArticles.publishedAt), desc(blogArticles.createdAt))
    const dynamicArticles = stored.map(toPublicArticle)
    const dynamicSlugs = new Set(dynamicArticles.map((article) => article.slug))
    return [...dynamicArticles, ...careerGuides.filter((article) => !dynamicSlugs.has(article.slug))]
  } catch (error) {
    console.error('[blog] gagal membaca artikel database; memakai artikel bawaan', error)
    return careerGuides
  }
}

export const getPublishedBlogArticle = cache(async (slug: string): Promise<PublicBlogArticle | undefined> => {
  try {
    const [article] = await db.select().from(blogArticles).where(and(
      eq(blogArticles.slug, slug),
      eq(blogArticles.status, 'published'),
    )).limit(1)
    if (article) return toPublicArticle(article)
  } catch (error) {
    console.error('[blog] gagal membaca artikel', error)
  }
  return careerGuides.find((article) => article.slug === slug)
})

export async function listRelatedBlogArticles(
  excludeSlug: string,
  category: string,
  limit = 3,
): Promise<RelatedBlogArticle[]> {
  let dynamicSummaries: RelatedBlogArticle[] = []
  try {
    dynamicSummaries = await db
      .select({
        slug: blogArticles.slug,
        title: blogArticles.title,
        category: blogArticles.category,
      })
      .from(blogArticles)
      .where(eq(blogArticles.status, 'published'))
      .orderBy(desc(blogArticles.publishedAt), desc(blogArticles.createdAt))
  } catch (error) {
    console.error('[blog] gagal membaca artikel terkait', error)
  }

  const seen = new Set(dynamicSummaries.map((item) => item.slug))
  const combined: RelatedBlogArticle[] = [
    ...dynamicSummaries,
    ...careerGuides
      .filter((item) => !seen.has(item.slug))
      .map((item) => ({ slug: item.slug, title: item.title, category: item.category })),
  ]

  return combined
    .filter((item) => item.slug !== excludeSlug)
    .sort((a, b) => Number(b.category === category) - Number(a.category === category))
    .slice(0, limit)
}
