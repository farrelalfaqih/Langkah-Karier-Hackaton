'use client'

import Link from 'next/link'
import { ArrowRight, ChevronDown, Search } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BookOpenCheck,
  BrainCircuit,
  CalendarClock,
  Clock3,
  FileQuestion,
} from '@/components/ui/theme-icons'
import * as React from 'react'

import { buttonVariants, Eyebrow } from '@/components/ui'
import { cn } from '@/lib/utils'
import { TRYOUT_CATEGORIES } from '../schema'
import { formatWibDateTime, getSimulationPhase } from '../simulation'

type TryoutCard = {
  id: string
  slug: string
  title: string
  description: string
  category: string
  accessType: 'free' | 'premium' | 'credit_only'
  creditPrice: number
  mode: 'practice' | 'simulation'
  simulationOpensAt: string | null
  simulationClosesAt: string | null
  questionCount: number
  durationMinutes: number
  attemptLimit: number | null
  sectionless: boolean
  sections: Array<{ id: string; title: string; durationMinutes: number; questions: unknown[] }>
}

export function TryoutIndex({ exams }: { exams: TryoutCard[] }) {
  const [query, setQuery] = React.useState('')
  const visible = React.useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('id-ID')
    return exams.filter((exam) => !needle || `${exam.title} ${exam.description} ${exam.category} ${exam.sections.map((section) => section.title).join(' ')}`.toLocaleLowerCase('id-ID').includes(needle))
  }, [exams, query])
  const groups = TRYOUT_CATEGORIES.map((category) => ({ category, exams: visible.filter((exam) => exam.category === category) }))
    .filter((group) => group.exams.length > 0)

  return <section className="mt-9" aria-labelledby="exam-list-title">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><Eyebrow>Kategori tes</Eyebrow><h2 id="exam-list-title" className="mt-2 text-3xl font-extrabold text-heading">Pilih kategori dan modul</h2><p className="mt-2 text-sm text-muted">{exams.length} modul publik · pilih modul dengan atau tanpa section</p></div><label className="flex h-12 w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 text-muted lg:max-w-sm"><Search className="h-4 w-4" /><span className="sr-only">Cari tryout</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari CPNS, TIU, psikotes..." className="min-w-0 flex-1 bg-transparent text-sm text-body outline-none" /></label></div>
    {groups.length ? <div className="mt-7 space-y-6">{groups.map((group, groupIndex) => <details key={group.category} open={groupIndex === 0 || Boolean(query)} className="group overflow-hidden rounded-[20px] border border-line bg-surface shadow-[0_10px_32px_rgba(37,77,134,.05)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-gradient-to-br from-white to-brand-50 px-6 py-5 sm:px-8"><div><Eyebrow>Kategori test</Eyebrow><h3 className="mt-1 text-2xl font-extrabold text-heading">{group.category}</h3><p className="mt-1 text-sm text-muted">{group.exams.length} modul tersedia</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-brand-600 shadow-sm"><ChevronDown className="h-5 w-5 transition group-open:rotate-180" /></span></summary>
      <div className="grid gap-5 p-5 sm:p-7 md:grid-cols-2 lg:grid-cols-3">{group.exams.map((exam) => {
        const isSimulation = exam.mode === 'simulation'
        const simPhase = getSimulationPhase({
          mode: exam.mode,
          simulationOpensAt: exam.simulationOpensAt,
          simulationClosesAt: exam.simulationClosesAt,
        })
        return <article key={exam.id} className="flex flex-col rounded-[20px] border border-line bg-surface p-5 shadow-[0_8px_26px_rgba(37,77,134,.045)]"><div className="flex items-start justify-between gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600"><BookOpenCheck className="h-5 w-5" /></span><span className={cn('rounded-full px-3 py-1.5 text-[10px] font-extrabold', exam.accessType === 'free' ? 'bg-emerald-50 text-positive' : 'bg-brand-50 text-brand-700')}>{exam.accessType === 'free' ? 'GRATIS' : exam.accessType === 'premium' ? `LANGKAH GO / ${exam.creditPrice} KREDIT` : `EKSKLUSIF · ${exam.creditPrice} KREDIT`}</span></div><div className="mt-4 flex flex-wrap items-center gap-2"><p className="text-[11px] font-extrabold uppercase tracking-[.13em] text-brand-600">Modul tryout</p>{isSimulation && <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider', simPhase === 'open' ? 'bg-emerald-50 text-positive' : simPhase === 'upcoming' ? 'bg-amber-50 text-amber-800' : 'bg-brand-50 text-brand-700')}>Simulasi</span>}</div><h4 className="mt-2 text-lg font-extrabold leading-snug text-heading">{exam.title}</h4><p className="mt-2 text-sm leading-6 text-muted">{exam.description}</p>{isSimulation && exam.simulationOpensAt && exam.simulationClosesAt && <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-brand-50 px-3 py-2 text-[11px] font-semibold leading-4 text-body"><CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" /><span>{formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}</span></p>}<div className="mt-4 rounded-xl bg-brand-50 p-3"><p className="text-[10px] font-extrabold uppercase tracking-[.1em] text-muted">{exam.sectionless ? 'Soal dalam modul' : 'Section di dalam modul'}</p><div className="mt-2 space-y-1.5">{exam.sectionless ? <p className="text-xs font-bold text-body">{exam.questionCount} soal · satu timer</p> : exam.sections.map((section, index) => <div key={section.id} className="flex items-center justify-between gap-3 text-xs"><span className="font-bold text-body">{index + 1}. {section.title}</span><span className="shrink-0 text-muted">{section.questions.length} soal</span></div>)}</div></div><div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-xs font-semibold text-muted"><span className="inline-flex items-center gap-1.5"><FileQuestion className="h-4 w-4" />{exam.questionCount} soal</span><span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" />{exam.durationMinutes} menit</span><span>{isSimulation && (simPhase === 'upcoming' || simPhase === 'open') ? '1 kali selama simulasi' : exam.attemptLimit === null ? 'Percobaan tanpa batas' : `${exam.attemptLimit} kesempatan`}</span></div><Link href={`/tryout/${exam.slug}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-5 w-full text-sm font-extrabold')}>Lihat modul <ArrowRight className="h-4 w-4" /></Link></article>
      })}</div>
    </details>)}</div> : <div className="mt-6 rounded-[20px] border border-dashed border-line bg-surface px-6 py-14 text-center"><BrainCircuit className="mx-auto h-10 w-10 text-brand-400" /><h3 className="mt-4 text-xl font-extrabold text-heading">{exams.length ? 'Tryout belum ditemukan' : 'Tryout sedang disiapkan'}</h3><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">{exams.length ? 'Coba kata kunci lainnya.' : 'Admin belum menerbitkan paket latihan. Silakan kembali lagi setelah paket pertama dipublikasikan.'}</p></div>}
  </section>
}
