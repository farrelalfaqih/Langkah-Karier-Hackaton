'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Search, Tags } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenText, Clock3 } from '@/components/ui/theme-icons'

import { Eyebrow } from '@/components/ui'

type BlogCard = {
  slug: string
  title: string
  description: string
  category: string
  tags: string[]
  readTime: string
  authorName?: string
  publishedAt: string
  coverImageUrl?: string | null
}

export function BlogIndex({ articles }: { articles: BlogCard[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Semua')
  const [tag, setTag] = useState('Semua')
  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(articles.map((article) => article.category)))],
    [articles],
  )
  const tags = useMemo(
    () => ['Semua', ...Array.from(new Set(articles.flatMap((article) => article.tags))).sort((a, b) => a.localeCompare(b, 'id-ID'))],
    [articles],
  )
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('id-ID')
    return articles.filter((article) => {
      const matchesCategory = category === 'Semua' || article.category === category
      const matchesTag = tag === 'Semua' || article.tags.includes(tag)
      const haystack = [article.title, article.description, article.category, ...article.tags]
        .join(' ')
        .toLocaleLowerCase('id-ID')
      return matchesCategory && matchesTag && (!needle || haystack.includes(needle))
    })
  }, [articles, category, query, tag])

  return (
    <section className="mt-12" aria-labelledby="all-articles-title">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Eyebrow>Jelajahi artikel</Eyebrow>
          <h2 id="all-articles-title" className="mt-2 text-3xl font-extrabold tracking-[-.035em] text-heading">
            Panduan untuk setiap langkah kariermu
          </h2>
        </div>
        <label className="flex h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 text-muted shadow-[0_6px_20px_rgba(34,75,135,.04)] lg:max-w-sm">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">Cari artikel</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari tips CV, interview, atau lamaran..."
            className="min-w-0 flex-1 bg-transparent text-sm text-body outline-none placeholder:text-muted"
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" aria-label="Filter kategori artikel">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            aria-pressed={category === item}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
              category === item
                ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                : 'border-line bg-surface text-body hover:border-brand-300 hover:text-brand-700'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {tags.length > 1 && <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Filter tag artikel"><span className="mr-1 inline-flex items-center gap-1.5 text-xs font-extrabold text-muted"><Tags size={14} />Tag:</span>{tags.map((item) => <button key={item} type="button" onClick={() => setTag(item)} aria-pressed={tag === item} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${tag === item ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-300' : 'bg-surface text-muted ring-1 ring-line hover:text-brand-700'}`}>{item}</button>)}</div>}

      {visible.length ? (
        <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((article) => (
            <article
              key={article.slug}
              className="group flex min-h-[315px] flex-col overflow-hidden rounded-[20px] border border-line bg-surface p-6 shadow-[0_8px_26px_rgba(37,77,134,.045)] transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_15px_36px_rgba(37,77,134,.09)]"
            >
              {article.coverImageUrl ? <div className="-mx-6 -mt-6 mb-5 overflow-hidden border-b border-line bg-brand-50"><Image src={article.coverImageUrl} alt="" width={720} height={400} unoptimized className="h-40 w-full object-cover transition duration-300 group-hover:scale-[1.02]" /></div> : null}
              <div className="flex items-start justify-between gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <BookOpenText size={23} aria-hidden="true" />
                </span>
                <span className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-extrabold text-brand-700">
                  {article.category}
                </span>
              </div>
              <h3 className="mt-5 text-xl font-extrabold leading-snug tracking-[-.025em] text-heading">
                <Link href={`/blog/${article.slug}`} className="before:absolute group-hover:text-brand-700">
                  {article.title}
                </Link>
              </h3>
              <p className="mt-3 flex-1 text-sm leading-6 text-muted">{article.description}</p>
              {article.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{article.tags.slice(0, 3).map((item) => <button key={item} type="button" onClick={() => setTag(item)} className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-muted hover:text-brand-700">#{item}</button>)}</div>}
              <p className="mt-4 text-xs font-semibold text-muted">Oleh {article.authorName ?? 'Tim Langkah Karier'}</p>
              <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Clock3 size={14} aria-hidden="true" /> {article.readTime}
                </span>
                <Link href={`/blog/${article.slug}`} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-700">
                  Baca <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-7 rounded-[20px] border border-dashed border-line bg-surface px-6 py-14 text-center">
          <Search className="mx-auto text-brand-400" size={30} aria-hidden="true" />
          <h3 className="mt-4 text-lg font-extrabold text-heading">Artikel belum ditemukan</h3>
          <p className="mt-2 text-sm text-muted">Coba kata kunci atau kategori lain.</p>
        </div>
      )}
    </section>
  )
}
