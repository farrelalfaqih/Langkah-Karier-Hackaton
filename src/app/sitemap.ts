import type { MetadataRoute } from "next";
import { careerGuides } from '@/lib/content/career-guides'

const baseUrl = 'https://langkahkarier.biz.id'
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let articles = careerGuides
  let tryouts: Array<{ slug: string; updatedAt: string }> = []
  let trainingPrograms: Array<{ slug: string; updatedAt: string }> = []
  try {
    const { listPublishedBlogArticles } = await import('@/features/blog/services/blog.service')
    articles = await listPublishedBlogArticles()
  } catch {
    // Build dan pengujian tanpa database tetap mendapat sitemap artikel bawaan.
  }
  try {
    const { listPublishedTryouts } = await import('@/features/tryouts/service')
    tryouts = await listPublishedTryouts()
  } catch {
    // Tryout publik ditambahkan saat database produksi tersedia.
  }
  try {
    const { listTrainingProgramsForSitemap } = await import('@/features/training/service')
    trainingPrograms = await listTrainingProgramsForSitemap()
  } catch {
    // Program pelatihan publik ditambahkan saat database produksi tersedia.
  }
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: '2026-10-14',
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/analisis-cv`,
      lastModified: '2026-10-14',
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/buat-cv`,
      lastModified: '2026-10-14',
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tracker-lamaran`,
      lastModified: '2026-10-14',
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/lowongan`,
      lastModified: '2026-11-17',
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: '2026-10-14',
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tryout`,
      lastModified: '2026-10-14',
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/bootcamp`,
      lastModified: '2026-10-17',
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privasi`,
      lastModified: '2026-11-12',
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  const guidePages: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${baseUrl}/blog/${article.slug}`,
    lastModified: article.updatedAt,
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  const tryoutPages: MetadataRoute.Sitemap = tryouts.map((exam) => ({
    url: `${baseUrl}/tryout/${exam.slug}`,
    lastModified: exam.updatedAt,
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  const trainingPages: MetadataRoute.Sitemap = trainingPrograms.map((program) => ({
    url: `${baseUrl}/bootcamp/${program.slug}`,
    lastModified: program.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  return [...staticPages, ...guidePages, ...tryoutPages, ...trainingPages]
}
