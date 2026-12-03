import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, LogIn } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BookOpenCheck,
  CalendarClock,
  Clock3,
  Coins,
  FileQuestion,
  ShieldCheck,
  Trophy,
} from '@/components/ui/theme-icons'

import { getCurrentUser } from '@/features/auth/server'
import { getPublishedTryout } from '@/features/tryouts/service'
import { formatWibDateTime, getSimulationPhase } from '@/features/tryouts/simulation'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const exam = await getPublishedTryout((await params).slug)
  if (!exam) return {}
  return { title: `${exam.title} — Langkah Karier`, description: exam.description, alternates: { canonical: `/tryout/${exam.slug}` }, robots: { index: true, follow: true }, openGraph: { title: exam.title, description: exam.description, url: `/tryout/${exam.slug}`, siteName: 'Langkah Karier', locale: 'id_ID', type: 'website' } }
}

export default async function TryoutDetailPage({ params }: Props) {
  const exam = await getPublishedTryout((await params).slug)
  if (!exam) notFound()
  const user = await getCurrentUser()
  const dashboardHref = `/dashboard/tryout/${exam.slug}`
  const isSimulation = exam.mode === 'simulation'
  const simPhase = getSimulationPhase({
    mode: exam.mode,
    simulationOpensAt: exam.simulationOpensAt,
    simulationClosesAt: exam.simulationClosesAt,
  })

  return <div className="min-h-screen bg-[color:var(--hx-f4f8ff)] px-5 py-10 text-[color:var(--hx-091b4a)] sm:px-6 lg:px-12 lg:py-14"><div className="mx-auto max-w-6xl">
    <Link href="/tryout" className="inline-flex items-center gap-2 text-sm font-extrabold text-brand-600"><ArrowLeft className="h-4 w-4" />Kembali ke daftar tryout</Link>
    <section className="mt-6 overflow-hidden rounded-[28px] border border-[color:var(--hx-d9e7f8)] bg-white shadow-[0_14px_42px_rgba(42,79,132,.06)]">
      <div className="bg-[linear-gradient(115deg,var(--hx-ffffff),var(--hx-eef5ff)_65%,var(--hx-e6f1ff))] px-7 py-9 sm:px-10 lg:px-14 lg:py-12">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-600">{exam.category}</p>
          {isSimulation && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 shadow-xs">
              <Trophy className="h-3 w-3" />
              Simulasi Berjadwal
            </span>
          )}
        </div>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-.04em] sm:text-5xl">{exam.title}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-[color:var(--hx-607596)]">{exam.description}</p>
        {isSimulation && exam.simulationOpensAt && exam.simulationClosesAt && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[color:var(--hx-cfe0f6)] bg-white/90 px-4 py-2 text-xs font-bold text-[color:var(--hx-20375c)]">
            <CalendarClock className="h-4 w-4 text-brand-600" />
            Jadwal simulasi: {formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}
          </p>
        )}
      </div>
      <div className="grid gap-4 p-7 sm:grid-cols-4 sm:p-10">
        <div className="rounded-2xl bg-[color:var(--hx-f6f9fe)] p-5"><FileQuestion className="h-5 w-5 text-brand-600" /><p className="mt-3 text-xs text-[color:var(--hx-7184a1)]">Jumlah soal</p><p className="mt-1 text-xl font-extrabold">{exam.questionCount}</p></div>
        <div className="rounded-2xl bg-[color:var(--hx-f6f9fe)] p-5"><Clock3 className="h-5 w-5 text-brand-600" /><p className="mt-3 text-xs text-[color:var(--hx-7184a1)]">Durasi</p><p className="mt-1 text-xl font-extrabold">{exam.durationMinutes} menit</p></div>
        <div className="rounded-2xl bg-[color:var(--hx-f6f9fe)] p-5"><Coins className="h-5 w-5 text-brand-600" /><p className="mt-3 text-xs text-[color:var(--hx-7184a1)]">Akses paket</p>{exam.promotionActive && <p className="mt-1 text-xs font-bold text-[color:var(--hx-8a9ab0)] line-through">{exam.listCreditPrice} Kredit</p>}<p className="mt-1 text-lg font-extrabold">{exam.accessType === 'free' ? 'Gratis' : exam.accessType === 'premium' ? `Langkah Go / ${exam.creditPrice} Kredit` : `${exam.creditPrice} Kredit`}</p><p className="mt-1 text-[11px] font-semibold text-[color:var(--hx-607596)]">{exam.accessType === 'credit_only' ? 'Eksklusif Kredit' : exam.accessType === 'premium' ? 'Bisa dibeli permanen' : 'Tanpa potongan Kredit'}</p>{exam.promotionActive && <p className="mt-1 text-[11px] font-bold text-emerald-700">Hemat {exam.discountPercentage}%</p>}</div>
        <div className="rounded-2xl bg-[color:var(--hx-f2fcf7)] p-5"><ShieldCheck className="h-5 w-5 text-emerald-600" /><p className="mt-3 text-xs text-emerald-700">Setelah dibuka</p><p className="mt-1 text-sm font-extrabold text-[color:var(--hx-134f3b)]">{isSimulation && (simPhase === 'upcoming' || simPhase === 'open') ? '1 kali selama periode simulasi' : exam.attemptLimit === null ? 'Percobaan tanpa batas' : `${exam.attemptLimit} kesempatan`}</p></div>
      </div>
      <div className="border-t border-[color:var(--hx-edf2f8)] px-7 py-7 sm:px-10"><div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><BookOpenCheck className="h-6 w-6" /></span><div><h2 className="text-lg font-extrabold">Section dalam modul</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[color:var(--hx-607596)]">Progres tersimpan otomatis. Percobaan yang terputus dapat dilanjutkan tanpa mengurangi kesempatan baru.</p><div className="mt-4 grid gap-2 sm:grid-cols-2">{exam.sections.map((section, index) => <div key={section.id} className="rounded-xl bg-[color:var(--hx-f6f9fe)] px-4 py-3 text-sm"><strong>{index + 1}. {section.title}</strong><span className="ml-2 text-[color:var(--hx-7184a1)]">{section.questions.length} soal · {section.durationMinutes} menit</span></div>)}</div></div></div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={user ? dashboardHref : `/login?next=${encodeURIComponent(dashboardHref)}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-extrabold text-white">{user ? <BookOpenCheck className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}{user ? 'Buka di dashboard' : 'Masuk untuk mengerjakan'}<ArrowRight className="h-4 w-4" /></Link>
          {isSimulation && user && (
            <Link href={`/dashboard/tryout/${exam.slug}/peringkat`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-bfd3f1)] bg-[color:var(--hx-eef5ff)] px-6 font-extrabold text-[color:var(--hx-1764ee)] hover:bg-[color:var(--hx-e1eeff)]">
              <Trophy className="h-4 w-4" />
              Lihat peringkat simulasi
            </Link>
          )}
        </div>
      </div>
    </section>
  </div></div>
}
