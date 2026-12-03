import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenText, Clock3, Sparkles } from '@/components/ui/theme-icons'

import { buttonVariants, Eyebrow, PageContainer, PageHero } from '@/components/ui'
import { BlogIndex } from '@/features/blog/components/BlogIndex'
import { listPublishedBlogArticles } from '@/features/blog/services/blog.service'
import { careerGuides } from '@/lib/content/career-guides'
import { cn } from '@/lib/utils'

function resolveSiteUrl(): string {
  const raw = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (raw) {
    try {
      return new URL(raw).toString().replace(/\/$/, '')
    } catch {
      // Fallback ke domain utama jika env tidak valid
    }
  }
  return 'https://langkahkarier.biz.id'
}

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Blog Karier, Tips CV, dan Lamaran Kerja — Langkah Karier',
  description: 'Artikel praktis tentang CV ATS, pencarian kerja, interview, dan pengelolaan lamaran untuk membantu perjalanan kariermu.',
  alternates: { canonical: '/blog' },
  keywords: ['tips CV', 'CV ATS', 'fresh graduate', 'lamaran kerja', 'panduan karier'],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Blog Karier — Langkah Karier',
    description: 'Tips CV, interview, dan strategi melamar yang praktis dan mudah diterapkan.',
    url: '/blog',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

export default async function BlogPage() {
  const siteUrl = resolveSiteUrl()
  const articles = await listPublishedBlogArticles()
  const featured = articles.find((article) => article.featured) ?? articles[0] ?? careerGuides[0]!
  const remaining = articles.filter((article) => article.slug !== featured.slug)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog Langkah Karier',
    description: metadata.description,
    url: `${siteUrl}/blog`,
    publisher: { '@type': 'Organization', name: 'Langkah Karier', url: siteUrl },
    blogPost: articles.map((article) => ({
      '@type': 'BlogPosting',
      headline: article.title,
      url: `${siteUrl}/blog/${article.slug}`,
      datePublished: article.publishedAt,
      dateModified: article.updatedAt,
      author: { '@type': 'Person', name: article.authorName ?? 'Tim Langkah Karier' },
    })),
  }

  return (
    <main className="min-h-screen bg-page py-10 text-heading lg:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <PageContainer width="default">
        <PageHero
          eyebrow="Wawasan untuk langkah berikutnya"
          eyebrowIcon={<Sparkles size={15} aria-hidden="true" />}
          title="Blog Langkah Karier"
          description="Tips membuat CV, mencari lowongan, menyiapkan interview, dan mengelola lamaran—ditulis agar mudah dipahami dan langsung bisa dipraktikkan."
          illustration={{ src: '/images/illustrations/career-builder-soft.webp', alt: 'Ilustrasi profesional muda menyusun CV', width: 1024, height: 1024 }}
          priorityImage
        />

        <article className="mt-7 grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-[0_8px_28px_rgba(37,77,134,.045)] lg:grid-cols-[1.18fr_.82fr]" aria-labelledby="featured-title">
          <div className="p-7 sm:p-9 lg:p-11">
            <Eyebrow icon={<BookOpenText size={16} aria-hidden="true" />}>Pilihan editor</Eyebrow>
            <p className="mt-5 text-sm font-bold text-brand-600">{featured.category}</p>
            <h2 id="featured-title" className="mt-2 max-w-3xl text-3xl font-extrabold leading-tight tracking-[-.035em] text-heading sm:text-4xl">
              {featured.title}
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted">{featured.description}</p>
            {featured.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{featured.tags.slice(0, 4).map((tag) => <span key={tag} className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-bold text-brand-700">#{tag}</span>)}</div>}
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-medium text-muted">
              <span className="inline-flex items-center gap-1.5"><Clock3 size={14} aria-hidden="true" />{featured.readTime}</span>
              <span>{featured.authorName ?? 'Tim Langkah Karier'}</span>
            </div>
            <Link href={`/blog/${featured.slug}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-7 text-sm font-extrabold')}>
              Baca artikel <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="relative min-h-[220px] overflow-hidden bg-gradient-to-br from-brand-50 to-brand-100 p-8">
            <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full border-[35px] border-white/50" />
            <div className="relative flex h-full items-center justify-center">
              <Image src="/images/illustrations/career-analysis-soft.webp" alt="Ilustrasi analisis dan perbaikan CV" width={1024} height={1024} priority className="h-[250px] w-[250px] object-contain sm:h-[290px] sm:w-[290px]" />
            </div>
          </div>
        </article>

        <BlogIndex articles={remaining} />

        <aside className="mt-12 flex flex-col items-start justify-between gap-6 rounded-[20px] bg-gradient-to-br from-brand-900 to-brand-600 px-7 py-8 text-white shadow-[0_14px_35px_rgba(18,82,205,.2)] sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-2xl font-extrabold tracking-[-.025em]">Sudah siap memperbaiki CV-mu?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-100">Terapkan panduan yang kamu baca, lalu gunakan analisis CV untuk menemukan bagian yang masih dapat diperkuat.</p>
          </div>
          <Link href="/analisis-cv" className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'shrink-0 text-sm font-extrabold')}>
            Analisis CV <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </aside>
      </PageContainer>
    </main>
  )
}
