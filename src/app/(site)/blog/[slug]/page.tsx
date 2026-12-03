import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenText, CalendarDays, Clock3, ShieldCheck } from '@/components/ui/theme-icons'
import { careerGuides } from '@/lib/content/career-guides'
import { getPublishedBlogArticle, listRelatedBlogArticles } from '@/features/blog/services/blog.service'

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

type BlogArticlePageProps = { params: Promise<{ slug: string }> }

function sectionId(heading: string) {
  return heading.toLocaleLowerCase('id-ID').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function formatDate(value: string) {
  const parsed = value.includes('T') ? new Date(value) : new Date(`${value}T00:00:00Z`)
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed)
}

export function generateStaticParams() {
  return careerGuides.map((article) => ({ slug: article.slug }))
}

export async function generateMetadata({ params }: BlogArticlePageProps): Promise<Metadata> {
  const article = await getPublishedBlogArticle((await params).slug)
  if (!article) return {}
  return {
    title: `${article.title} — Langkah Karier`,
    description: article.description,
    keywords: article.tags,
    alternates: { canonical: `/blog/${article.slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      title: article.title,
      description: article.description,
      url: `/blog/${article.slug}`,
      siteName: 'Langkah Karier',
      locale: 'id_ID',
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.authorName ?? 'Tim Langkah Karier'],
    },
  }
}

export default async function BlogArticlePage({ params }: BlogArticlePageProps) {
  const article = await getPublishedBlogArticle((await params).slug)
  if (!article) notFound()
  const siteUrl = resolveSiteUrl()
  const pageUrl = `${siteUrl}/blog/${article.slug}`
  const related = await listRelatedBlogArticles(article.slug, article.category, 3)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting', headline: article.title, description: article.description,
        datePublished: article.publishedAt, dateModified: article.updatedAt, mainEntityOfPage: pageUrl,
        author: { '@type': 'Person', name: article.authorName ?? 'Tim Langkah Karier' },
        publisher: { '@type': 'Organization', name: 'Langkah Karier', url: siteUrl,
          logo: { '@type': 'ImageObject', url: `${siteUrl}/images/brand/logo-mark-langkah-karier.webp` } },
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${siteUrl}/blog` },
          { '@type': 'ListItem', position: 3, name: article.title, item: pageUrl },
        ],
      },
    ],
  }

  return (
    <div className="min-h-screen bg-[color:var(--hx-f4f8ff)] px-5 py-10 text-heading sm:px-6 lg:px-12 lg:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className="mx-auto max-w-7xl">
        <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-extrabold text-brand-600 hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Kembali ke semua artikel
        </Link>

        <header className="mt-7 rounded-[24px] border border-[color:var(--hx-dce8f8)] bg-white px-6 py-9 shadow-[0_10px_32px_rgba(37,77,134,.045)] sm:px-10 sm:py-11 lg:px-14">
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand-600">{article.category}</p>
          <h1 className="mt-4 max-w-5xl text-4xl font-extrabold leading-[1.13] tracking-[-.045em] sm:text-5xl lg:text-[54px]">{article.title}</h1>
          <p className="mt-6 max-w-4xl text-lg leading-8 text-[color:var(--hx-5c7191)]">{article.description}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[color:var(--hx-e8eff8)] pt-6 text-sm text-[color:var(--hx-7184a1)]">
            <span className="inline-flex items-center gap-2"><BookOpenText size={16} aria-hidden="true" /> {article.authorName ?? 'Tim Langkah Karier'}</span>
            <span className="inline-flex items-center gap-2"><Clock3 size={16} aria-hidden="true" /> {article.readTime}</span>
            <time dateTime={article.updatedAt} className="inline-flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" /> Diperbarui {formatDate(article.updatedAt)}</time>
          </div>
          {article.tags.length > 0 && <div className="mt-5 flex flex-wrap gap-2" aria-label="Tag artikel">{article.tags.map((tag) => <span key={tag} className="rounded-full bg-[color:var(--hx-f1f6ff)] px-3 py-1.5 text-xs font-bold text-brand-600">#{tag}</span>)}</div>}
        </header>

        {article.coverImageUrl ? <div className="mt-7 overflow-hidden rounded-[24px] border border-[color:var(--hx-dce8f8)] bg-white shadow-[0_8px_28px_rgba(37,77,134,.04)]"><Image src={article.coverImageUrl} alt={`Gambar cover ${article.title}`} width={1400} height={760} unoptimized priority className={article.coverImageUrl.endsWith('.svg') ? 'w-full bg-[color:var(--hx-f7faff)] object-contain' : 'max-h-[560px] w-full object-cover'} /></div> : null}

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="rounded-[24px] border border-[color:var(--hx-dce8f8)] bg-white px-6 py-9 shadow-[0_8px_28px_rgba(37,77,134,.04)] sm:px-10 lg:px-14">
            <div className="space-y-12">
              {article.sections.map((section) => (
                <section key={section.heading} id={sectionId(section.heading)} className="scroll-mt-28">
                  <h2 className="text-2xl font-extrabold leading-tight tracking-[-.025em] text-[color:var(--hx-0c1d48)] sm:text-3xl">{section.heading}</h2>
                  <div className="mt-4 space-y-4 text-[1.02rem] leading-8 text-[color:var(--hx-405778)]">
                    {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </div>
                  {section.image ? (
                    <div className="mt-5 overflow-hidden rounded-2xl border border-[color:var(--hx-e2ebf7)] bg-[color:var(--hx-f7faff)]">
                      <Image src={section.image.src} alt={section.image.alt} width={1200} height={640} unoptimized className="max-h-[420px] w-full object-contain" />
                    </div>
                  ) : null}
                  {section.bullets ? (
                    <ul className="mt-5 space-y-3 text-[1.02rem] leading-8 text-[color:var(--hx-405778)]">
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex gap-3"><span className="mt-[11px] h-2 w-2 shrink-0 rounded-full bg-brand-600" /> <span>{bullet}</span></li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>

            <aside className="mt-12 rounded-[20px] border border-[color:var(--hx-cfe0f6)] bg-[linear-gradient(110deg,var(--hx-f4f8ff),var(--hx-eaf3ff))] p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm"><ShieldCheck size={24} aria-hidden="true" /></span>
                <div>
                  <h2 className="text-xl font-extrabold text-heading">Gunakan saran sesuai situasimu</h2>
                  <p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">Panduan ini bersifat edukatif. Pastikan informasi pada CV dan lamaran tetap akurat, dapat dibuktikan, dan sesuai kebutuhan posisi.</p>
                </div>
              </div>
            </aside>

            <section className="mt-8" aria-labelledby="related-tools-title">
              <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-600">Terapkan panduan</p>
              <h2 id="related-tools-title" className="mt-2 text-2xl font-extrabold text-heading">Fitur Langkah Karier yang relevan</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  { href: '/analisis-cv', label: 'Analisis CV', text: 'Tinjau struktur dan prioritas perbaikan CV.' },
                  { href: '/buat-cv', label: 'Buat CV', text: 'Susun CV dalam editor dan lihat preview.' },
                  { href: '/tracker-lamaran', label: 'Tracker lamaran', text: 'Catat proses dan tindak lanjut lamaran.' },
                ].map((item) => (
                  <Link key={item.href} href={item.href} className="rounded-2xl border border-[color:var(--hx-dce8f8)] bg-white p-4 transition hover:border-[color:var(--hx-9dbcf2)] hover:bg-[color:var(--hx-f8fbff)]">
                    <span className="font-extrabold text-brand-600">{item.label}</span>
                    <span className="mt-2 block text-sm leading-6 text-[color:var(--hx-607596)]">{item.text}</span>
                  </Link>
                ))}
              </div>
            </section>
          </article>

          <aside className="sticky top-24 hidden rounded-[20px] border border-[color:var(--hx-dce8f8)] bg-white p-5 shadow-[0_8px_24px_rgba(37,77,134,.04)] lg:block">
            <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-600">Dalam artikel ini</p>
            <nav className="mt-4 grid gap-1.5" aria-label="Daftar isi artikel">
              {article.sections.map((section, index) => (
                <a key={section.heading} href={`#${sectionId(section.heading)}`} className="rounded-lg px-3 py-2 text-sm leading-5 text-[color:var(--hx-5c7191)] transition hover:bg-[color:var(--hx-edf4ff)] hover:text-brand-600">
                  <span className="mr-2 text-xs font-extrabold text-[color:var(--hx-9aabc2)]">{String(index + 1).padStart(2, '0')}</span>{section.heading}
                </a>
              ))}
            </nav>
            <div className="mt-5 border-t border-[color:var(--hx-e7eef8)] pt-5">
              <Link href="/analisis-cv" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-extrabold text-white">
                Analisis CV <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>

        <section className="mt-12" aria-labelledby="related-title">
          <div className="flex items-end justify-between gap-4">
            <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-600">Baca selanjutnya</p><h2 id="related-title" className="mt-2 text-3xl font-extrabold tracking-[-.035em]">Artikel terkait</h2></div>
            <Link href="/blog" className="hidden items-center gap-2 text-sm font-extrabold text-brand-600 sm:inline-flex">Semua artikel <ArrowRight size={16} /></Link>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {related.map((item) => (
              <article key={item.slug} className="rounded-[20px] border border-[color:var(--hx-dce8f8)] bg-white p-6">
                <p className="text-xs font-extrabold text-brand-600">{item.category}</p>
                <h3 className="mt-3 text-lg font-extrabold leading-snug text-heading"><Link href={`/blog/${item.slug}`} className="hover:text-brand-600">{item.title}</Link></h3>
                <Link href={`/blog/${item.slug}`} className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-600">Baca artikel <ArrowRight size={15} /></Link>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
