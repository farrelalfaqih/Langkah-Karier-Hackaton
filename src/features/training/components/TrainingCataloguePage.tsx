import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Laptop, MapPin, Search } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { Award, CalendarDays, Clock3, GraduationCap } from '@/components/ui/theme-icons'
import { z } from 'zod'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { Button, buttonVariants, Eyebrow, PageContainer, PageHero } from '@/components/ui'
import { trainingCategoryLabels, trainingModeLabels } from '@/features/training/admin'
import { listPublishedTrainingPrograms } from '@/features/training/service'
import { cn } from '@/lib/utils'

const querySchema = z.object({
  q: z.string().trim().max(120).default(''),
  category: z.enum(['', 'technology', 'business', 'career', 'language', 'design', 'other']).default(''),
  deliveryMode: z.enum(['', 'online', 'offline', 'hybrid']).default(''),
  sort: z.enum(['newest', 'deadline', 'title']).default('newest'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
})

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export async function TrainingCataloguePage({
  searchParams,
  basePath = '/bootcamp',
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
  basePath?: '/bootcamp' | '/dashboard/bootcamp'
}) {
  const parsed = querySchema.safeParse(await searchParams)
  const input = parsed.success ? parsed.data : querySchema.parse({})
  const result = await listPublishedTrainingPrograms({
    q: input.q || undefined,
    category: input.category || undefined,
    deliveryMode: input.deliveryMode || undefined,
    sort: input.sort,
    page: input.page,
  })
  const pages = Math.max(1, Math.ceil(result.total / result.limit))

  function href(page: number) {
    const params = new URLSearchParams()
    if (input.q) params.set('q', input.q)
    if (input.category) params.set('category', input.category)
    if (input.deliveryMode) params.set('deliveryMode', input.deliveryMode)
    if (input.sort !== 'newest') params.set('sort', input.sort)
    if (page > 1) params.set('page', String(page))
    return `${basePath}${params.size ? `?${params}` : ''}`
  }

  const isDashboard = basePath === '/dashboard/bootcamp'

  return <PageContainer width={isDashboard ? 'full' : 'default'} className="px-0 sm:px-0">
    {isDashboard ? (
      <DashboardHero
        eyebrowIcon={<GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Bootcamp & Pelatihan Langkah Karier"
        title="Bootcamp & Pelatihan"
        description="Temukan program belajar dari penyelenggara pilihan untuk menambah skill, sertifikat, dan kesiapan karier."
        quote="Tambah skill dan sertifikat baru untuk memperluas peluang kariermu!"
        illustration={{ src: '/images/illustrations/career-learning-soft.webp', alt: '', width: 700, height: 520 }}
      />
    ) : (
      <PageHero
        compact
        eyebrow="Tingkatkan kemampuanmu"
        eyebrowIcon={<GraduationCap className="h-5 w-5" />}
        title={<>Bootcamp & <span className="text-brand-600">Pelatihan</span></>}
        description="Temukan program belajar dari penyelenggara pilihan untuk menambah skill, sertifikat, dan kesiapan karier."
        illustration={{ src: '/images/illustrations/career-learning-soft.webp', alt: '', width: 700, height: 520 }}
        priorityImage
      />
    )}

    <form action={basePath} className="mt-5 grid gap-3 rounded-2xl border border-line bg-surface p-4 lg:grid-cols-[1fr_200px_180px_170px_auto]">
      <label className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-4"><Search className="h-5 w-5 text-muted" /><span className="sr-only">Cari program</span><input name="q" defaultValue={input.q} maxLength={120} placeholder="Cari program atau penyelenggara..." className="min-w-0 flex-1 bg-transparent text-sm text-body outline-none" /></label>
      <label><span className="sr-only">Kategori</span><select name="category" defaultValue={input.category} className="min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-sm text-body"><option value="">Semua kategori</option>{Object.entries(trainingCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Metode belajar</span><select name="deliveryMode" defaultValue={input.deliveryMode} className="min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-sm text-body"><option value="">Semua metode</option>{Object.entries(trainingModeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="sr-only">Urutan</span><select name="sort" defaultValue={input.sort} className="min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-sm text-body"><option value="newest">Terbaru</option><option value="deadline">Segera ditutup</option><option value="title">Nama A–Z</option></select></label>
      <Button size="lg" className="min-h-12 px-5 text-sm font-bold">Cari Program</Button>
    </form>

    <div className="mt-7 flex items-end justify-between gap-4"><div><Eyebrow>Program tersedia</Eyebrow><h2 className="mt-1 text-2xl font-extrabold text-heading">{result.total} bootcamp dan pelatihan</h2></div></div>

    {result.items.length === 0 ? <section className="mt-5 rounded-2xl border border-dashed border-line bg-surface px-6 py-16 text-center"><GraduationCap className="mx-auto h-10 w-10 text-brand-400" /><h2 className="mt-4 text-xl font-bold text-heading">Belum ada program yang cocok</h2><p className="mt-2 text-sm text-muted">Coba ubah kata pencarian atau filter yang digunakan.</p></section> : (
      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {result.items.map((program) => <article key={program.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_12px_30px_rgba(44,93,164,.06)]">
          <div className="relative h-48 shrink-0 bg-brand-50">{program.imageUrl ? <Image src={program.imageUrl} alt={program.imageAlt || `Poster ${program.title}`} fill unoptimized className="object-cover" /> : <Image src="/images/illustrations/career-builder-soft.webp" alt="" fill className="object-contain p-4" />}</div>
          <div className="flex flex-1 flex-col p-5">
            <div className="flex flex-wrap gap-2"><span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-extrabold text-brand-700">{trainingCategoryLabels[program.category as keyof typeof trainingCategoryLabels]}</span><span className={cn('rounded-full px-2.5 py-1 text-[10px] font-extrabold', program.feeType === 'free' ? 'bg-emerald-50 text-positive' : 'bg-brand-50 text-brand-700')}>{program.feeType === 'free' ? 'GRATIS' : rupiah.format(program.priceAmount ?? 0)}</span></div>
            <h3 className="mt-3 text-lg font-extrabold leading-6 text-heading">{program.title}</h3><p className="mt-1 text-sm font-semibold text-muted">{program.providerName}</p>
            <div className="mb-5 mt-4 grid gap-2 text-xs text-body"><p className="flex items-center gap-2">{program.deliveryMode === 'online' ? <Laptop className="h-4 w-4 shrink-0" /> : <MapPin className="h-4 w-4 shrink-0" />}{trainingModeLabels[program.deliveryMode as keyof typeof trainingModeLabels]}{program.deliveryMode !== 'online' && program.locationText ? ` · ${program.locationText}` : ''}</p><p className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0" />{program.durationText}</p><p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0" />Daftar sebelum {date.format(new Date(program.registrationDeadline))}</p>{program.certificateAvailable && <p className="flex items-center gap-2"><Award className="h-4 w-4 shrink-0" />Sertifikat tersedia</p>}</div>
            <Link href={`${basePath}/${program.slug}`} className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'mt-auto w-full text-sm font-bold')}>Lihat Program <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </article>)}
      </div>
    )}

    {pages > 1 && <nav aria-label="Halaman program" className="mt-8 flex items-center justify-center gap-3"><Link aria-disabled={result.page <= 1} href={href(Math.max(1, result.page - 1))} className={cn(buttonVariants({ variant: 'outline' }), result.page <= 1 && 'pointer-events-none opacity-40')}>Sebelumnya</Link><span className="text-sm text-muted">Halaman {result.page} / {pages}</span><Link aria-disabled={result.page >= pages} href={href(Math.min(pages, result.page + 1))} className={cn(buttonVariants({ variant: 'outline' }), result.page >= pages && 'pointer-events-none opacity-40')}>Berikutnya</Link></nav>}
  </PageContainer>
}
