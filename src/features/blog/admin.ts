import { z } from 'zod'

import { careerGuides } from '@/lib/content/career-guides'
import { parseBlogContent, slugifyBlogTitle } from './content'

const MAX_BLOG_FORM_BYTES = 6 * 1024 * 1024

const BlogArticleInputSchema = z.object({
  title: z.string().trim().min(5, 'Judul minimal 5 karakter.').max(200),
  slug: z.string().trim().min(3).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.'),
  description: z.string().trim().min(20, 'Ringkasan minimal 20 karakter.').max(500),
  authorName: z.string().trim().min(2, 'Nama penulis minimal 2 karakter.').max(100, 'Nama penulis maksimal 100 karakter.'),
  category: z.string().trim().min(2).max(80),
  content: z.string().trim().min(100, 'Isi artikel minimal 100 karakter.').max(60_000),
  status: z.enum(['draft', 'published']),
})

export function parseBlogArticleForm(form: FormData) {
  const title = String(form.get('title') ?? '')
  const parsed = BlogArticleInputSchema.safeParse({
    title,
    slug: String(form.get('slug') ?? '') || slugifyBlogTitle(title),
    description: String(form.get('description') ?? ''),
    authorName: String(form.get('authorName') ?? ''),
    category: String(form.get('category') ?? ''),
    content: String(form.get('content') ?? ''),
    status: String(form.get('status') ?? 'draft'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data artikel tidak valid.' } as const
  }
  const sections = parseBlogContent(parsed.data.content)
  if (sections.length === 0) return { error: 'Isi artikel harus memiliki setidaknya satu bagian.' } as const
  const tags = Array.from(new Set(String(form.get('tags') ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)))
    .slice(0, 12)
  if (tags.some((tag) => tag.length > 40)) return { error: 'Setiap tag maksimal 40 karakter.' } as const
  return { data: { ...parsed.data, tags } } as const
}

export function isBuiltInBlogSlug(slug: string) {
  return careerGuides.some((article) => article.slug === slug)
}

export function blogDatabaseErrorCode(error: unknown) {
  const candidate = error instanceof Error && 'cause' in error ? error.cause : error
  return candidate && typeof candidate === 'object' && 'code' in candidate ? String(candidate.code) : null
}

export function isBlogFormTooLarge(request: Request) {
  const value = request.headers.get('content-length')
  if (!value) return false
  const bytes = Number(value)
  return Number.isFinite(bytes) && bytes > MAX_BLOG_FORM_BYTES
}
