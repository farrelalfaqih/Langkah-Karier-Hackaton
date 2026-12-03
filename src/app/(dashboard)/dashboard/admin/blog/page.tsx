import type { Metadata } from 'next'
import { desc } from 'drizzle-orm'

import { CareerBanner } from '@/components/ui/career-banner'
import { db } from '@/db'
import { blogArticles } from '@/db/schema/blog'
import { BlogAdminPanel, type AdminBlogArticle } from '@/features/admin/components/BlogAdminPanel'
import { requireAdmin } from '@/features/auth/server'

export const metadata: Metadata = { title: 'Kelola Blog — Langkah Karier' }

export default async function BlogAdminPage() {
  await requireAdmin()
  const articles = await db.select().from(blogArticles).orderBy(desc(blogArticles.updatedAt)).limit(200)
  const serialized: AdminBlogArticle[] = articles.map((article) => ({
    ...article,
    publishedAt: article.publishedAt?.toISOString() ?? null,
    updatedAt: article.updatedAt.toISOString(),
  }))
  return <div className="mx-auto max-w-[1280px] space-y-6">
    <CareerBanner kind="admin" title="Blog & Artikel" description="Tulis panduan karier, unggah gambar cover, simpan sebagai draft, lalu terbitkan saat sudah siap." />
    <BlogAdminPanel initialArticles={serialized} />
  </div>
}
