import Link from 'next/link'
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Code2,
  MapPin,
  Megaphone,
  Palette,
  SearchIcon,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BriefcaseBusiness, Lightbulb, WalletCards } from '@/components/ui/theme-icons'
import { z } from 'zod'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { JobPreviewList } from '@/components/dashboard/JobPreviewList'
import { Button, buttonVariants, PageContainer, PageHero } from '@/components/ui'
import { getJobCatalogueView } from '@/features/jobs/server/catalogue-view'
import type { JobCategory } from '@/features/jobs/services/job-catalogue.service'
import { getSavedJobIds } from '@/features/jobs/services/saved-jobs.service'
import { cn } from '@/lib/utils'

const categoryValues = [
  'administration',
  'marketing',
  'design',
  'technology',
  'finance',
  'human_resources',
] as const

const searchSchema = z.object({
  q: z.string().trim().max(120).default(''),
  city: z.string().trim().max(80).default(''),
  employmentType: z
    .enum(['', 'full_time', 'part_time', 'contract', 'internship', 'temporary'])
    .default(''),
  workMode: z.enum(['', 'onsite', 'hybrid', 'remote']).default(''),
  category: z.enum(['', ...categoryValues]).default(''),
  sort: z.enum(['newest', 'title']).default('newest'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
})

const categories: Array<{
  value: '' | JobCategory
  label: string
  icon: typeof BriefcaseBusiness
}> = [
  { value: '', label: 'Semua', icon: BriefcaseBusiness },
  { value: 'administration', label: 'Administrasi', icon: SlidersHorizontal },
  { value: 'marketing', label: 'Marketing', icon: Megaphone },
  { value: 'design', label: 'Design', icon: Palette },
  { value: 'technology', label: 'IT & Software', icon: Code2 },
  { value: 'finance', label: 'Finance', icon: WalletCards },
  { value: 'human_resources', label: 'Human Resource', icon: UsersRound },
]

const locations = ['Jakarta', 'Bandung', 'Surabaya', 'Tangerang', 'Bekasi', 'Bali']
const perPage = 20

interface JobCataloguePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
  basePath: '/lowongan' | '/dashboard/lowongan'
  analysisHref: '/analisis-cv' | '/dashboard/analisis-baru'
  presentation: 'public' | 'dashboard'
  userId?: string | null
}

export async function JobCataloguePage({
  searchParams,
  basePath,
  analysisHref,
  presentation,
  userId = null,
}: JobCataloguePageProps) {
  const parsed = searchSchema.safeParse(await searchParams)
  const input = parsed.success ? parsed.data : searchSchema.parse({})
  const catalogue = parsed.success
    ? await getJobCatalogueView({
        page: input.page,
        limit: perPage,
        q: input.q || undefined,
        city: input.city || undefined,
        employmentType: input.employmentType || undefined,
        workMode: input.workMode || undefined,
        category: input.category || undefined,
        sort: input.sort,
      })
    : null
  const total = catalogue?.data?.total ?? 0
  const pages = Math.min(1000, Math.max(1, Math.ceil(total / perPage)))
  const items = catalogue?.data?.items ?? []
  const savedJobIds = new Set(
    userId ? await getSavedJobIds(userId, items.map((item) => item.id)) : [],
  )

  function href(overrides: Partial<typeof input>) {
    const next = { ...input, ...overrides }
    const params = new URLSearchParams()
    if (next.q) params.set('q', next.q)
    if (next.city) params.set('city', next.city)
    if (next.employmentType) params.set('employmentType', next.employmentType)
    if (next.workMode) params.set('workMode', next.workMode)
    if (next.category) params.set('category', next.category)
    if (next.sort !== 'newest') params.set('sort', next.sort)
    if (next.page > 1) params.set('page', String(next.page))
    const query = params.toString()
    return `${basePath}${query ? `?${query}` : ''}`
  }

  return (
    <PageContainer width={presentation === 'public' ? 'default' : 'full'} className={presentation === 'dashboard' ? 'px-0 sm:px-0' : undefined}>
      {presentation === 'public' ? (
        <PageHero
          compact
          eyebrow="Temukan Peluang Karier"
          eyebrowIcon={<BriefcaseBusiness className="h-4 w-4" />}
          title={<>Lowongan <span className="text-brand-600">Kerja</span></>}
          description="Cari posisi yang sesuai dan lihat informasi dari sumber lowongan aslinya untuk langkah karier yang lebih pasti."
          illustration={{ src: '/images/illustrations/career-applications-soft.webp', alt: '', width: 960, height: 640 }}
          priorityImage
        />
      ) : (
        <DashboardHero
          eyebrowIcon={<BriefcaseBusiness className="h-4 w-4 shrink-0" aria-hidden="true" />}
          eyebrow="Lowongan Kerja Langkah Karier"
          title="Lowongan Kerja"
          description="Cari posisi yang sesuai dan lihat informasi dari sumber lowongan aslinya untuk langkah karier yang lebih pasti."
          quote="Temukan peluang terbaik yang sesuai dengan target kariermu!"
          illustration={{ src: '/images/illustrations/career-applications-soft.webp', alt: '', width: 960, height: 640 }}
        />
      )}

      <form
        action={basePath}
        method="get"
        role="search"
        className="mt-4 grid gap-3 rounded-[20px] border border-line bg-surface p-4 lg:grid-cols-[minmax(260px,1fr)_180px_180px_160px_auto]"
      >
        <label className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-line px-4 focus-within:border-brand-300">
          <SearchIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-muted" />
          <span className="sr-only">Cari posisi atau perusahaan</span>
          <input
            name="q"
            maxLength={120}
            defaultValue={input.q}
            placeholder="Cari posisi atau perusahaan..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <label className="relative flex min-h-12 items-center gap-2 rounded-xl border border-line px-3">
          <MapPin className="h-4 w-4 shrink-0 text-muted" />
          <span className="sr-only">Lokasi</span>
          <select
            name="city"
            defaultValue={input.city}
            className="min-w-0 flex-1 appearance-none bg-transparent pr-5 text-sm text-body outline-none"
          >
            <option value="">Semua lokasi</option>
            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted" />
        </label>
        <label className="relative flex min-h-12 items-center gap-2 rounded-xl border border-line px-3">
          <BriefcaseBusiness className="h-4 w-4 shrink-0 text-muted" />
          <span className="sr-only">Tipe pekerjaan</span>
          <select
            name="employmentType"
            defaultValue={input.employmentType}
            className="min-w-0 flex-1 appearance-none bg-transparent pr-5 text-sm text-body outline-none"
          >
            <option value="">Tipe pekerjaan</option>
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time</option>
            <option value="contract">Kontrak</option>
            <option value="internship">Magang</option>
            <option value="temporary">Sementara</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted" />
        </label>
        <label className="relative flex min-h-12 items-center gap-2 rounded-xl border border-line px-3">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted" />
          <span className="sr-only">Urutan</span>
          <select
            name="sort"
            defaultValue={input.sort}
            className="min-w-0 flex-1 appearance-none bg-transparent pr-5 text-sm text-body outline-none"
          >
            <option value="newest">Terbaru</option>
            <option value="title">A–Z</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted" />
        </label>
        {input.category && <input type="hidden" name="category" value={input.category} />}
        {input.workMode && <input type="hidden" name="workMode" value={input.workMode} />}
        <Button size="lg" className="min-h-12 px-6 text-sm font-extrabold">
          Cari Lowongan <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <nav className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Kategori lowongan">
        {categories.map(({ value, label, icon: Icon }) => (
          <Link
            key={value || 'all'}
            href={href({ category: value, page: 1 })}
            aria-current={input.category === value ? 'page' : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${
              input.category === value
                ? 'border-brand-600 bg-brand-50 text-brand-700'
                : 'border-line bg-surface text-body hover:border-brand-300'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>

      {userId && (
        <div className="mt-3 flex justify-end">
          <Link
            href="/dashboard/lowongan/tersimpan"
            className={buttonVariants({ variant: 'secondary' })}
          >
            <Bookmark className="h-4 w-4" />
            Lowongan tersimpan
          </Link>
        </div>
      )}

      {!parsed.success ? (
        <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Filter pencarian tidak valid. Silakan atur ulang pencarian.
        </p>
      ) : (
        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section
            className="overflow-hidden rounded-[20px] border border-line bg-surface"
            aria-label="Daftar lowongan"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <p className="text-sm font-bold text-body">
                {total.toLocaleString('id-ID')} lowongan ditemukan
                {input.q ? ` untuk “${input.q}”` : ''}
              </p>
              <span className="text-xs font-semibold text-muted">
                {input.sort === 'title' ? 'Urutan A–Z' : 'Terbaru dulu'}
              </span>
            </div>
            <JobPreviewList
              items={items}
              status={catalogue?.status ?? 'unavailable'}
              detailBasePath={basePath}
              showSaveAction
              authenticated={Boolean(userId)}
              savedJobIds={savedJobIds}
            />
          </section>

          <aside className="space-y-5 xl:sticky xl:top-24">
            <section className="rounded-[20px] border border-line bg-surface p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-500">
                  <Lightbulb className="h-5 w-5" />
                </span>
                <h2 className="font-extrabold text-heading">Tips Mencari Lowongan</h2>
              </div>
              <div className="mt-5 space-y-4 text-sm leading-6 text-body">
                <p><strong className="text-heading">Gunakan kata kunci spesifik</strong><br />Cari berdasarkan posisi, skill, atau nama perusahaan.</p>
                <p><strong className="text-heading">Perbarui CV sebelum melamar</strong><br />Pastikan pengalaman dan keahlian terbarumu sudah tercantum.</p>
                <p><strong className="text-heading">Periksa sumber asli</strong><br />Baca detail dan persyaratan langsung dari tautan lowongan.</p>
              </div>
              <Link href="/blog" className={cn(buttonVariants({ variant: 'ghost' }), 'mt-5 px-0 font-extrabold')}>
                Lihat panduan karier <ArrowRight className="h-4 w-4" />
              </Link>
            </section>
            <section className="rounded-[20px] border border-line bg-gradient-to-br from-brand-50 to-surface p-6">
              <h2 className="font-extrabold text-heading">CV siap untuk melamar?</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Analisis CV membantu menemukan bagian yang perlu diperkuat sebelum dikirim.
              </p>
              <Link
                href={analysisHref}
                className={cn(buttonVariants({ size: 'lg' }), 'mt-5 min-h-11 px-5 text-sm font-extrabold')}
              >
                Analisis CV
              </Link>
            </section>
          </aside>
        </div>
      )}

      {catalogue?.status === 'ready' && pages > 1 && (
        <nav aria-label="Halaman lowongan" className="mt-5 flex items-center justify-between gap-3 text-sm">
          {input.page > 1 ? (
            <Link href={href({ page: input.page - 1 })} className={buttonVariants({ variant: 'outline' })}>
              Sebelumnya
            </Link>
          ) : <span />}
          <span className="text-muted">Halaman {input.page} / {pages}</span>
          {input.page < pages ? (
            <Link href={href({ page: input.page + 1 })} className={buttonVariants({ variant: 'outline' })}>
              Berikutnya
            </Link>
          ) : <span />}
        </nav>
      )}
    </PageContainer>
  )
}
