import Link from 'next/link'
import { ArrowRight, CheckCircle2, LockKeyhole } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BookOpenCheck,
  CalendarClock,
  Clock3,
  Coins,
  Crown,
  FileQuestion,
  Trophy,
} from '@/components/ui/theme-icons'

import type { ActiveTryoutAccessInfo } from '../access.service'
import { TRYOUT_CATEGORIES } from '../schema'
import type { PublicTryoutExam } from '../service'
import { formatWibDateTime, getSimulationPhase } from '../simulation'

const accessDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

function formatUnlockedSource(exam: PublicTryoutExam, access?: ActiveTryoutAccessInfo) {
  if (access?.priceSource === 'langkah_go' && access.accessExpiresAt) {
    return `Akses dari Langkah Go (sampai ${accessDateFormatter.format(access.accessExpiresAt)})`
  }
  if (exam.accessType === 'free' || access?.priceSource === 'free') {
    return 'Gratis · Sudah terbuka'
  }
  return 'Sudah dibeli'
}

export function DashboardTryoutCatalog({ exams, unlockedIds, activeAccessMap, hasLangkahGo }: { exams: PublicTryoutExam[]; unlockedIds: Set<string>; activeAccessMap?: Map<string, ActiveTryoutAccessInfo>; hasLangkahGo: boolean }) {
  if (!exams.length) return <div className="relative mt-6 min-h-[300px] overflow-hidden rounded-[26px] border border-dashed border-[color:var(--hx-a9c8f4)] bg-[linear-gradient(180deg,var(--hx-ffffff),var(--hx-fbfdff))] px-6 py-14 text-center"><div className="relative z-10 mx-auto grid h-20 w-24 place-items-center rounded-[22px] bg-[linear-gradient(145deg,var(--hx-f7faff),var(--hx-e5efff))] text-[color:var(--hx-1764ee)] shadow-[0_14px_30px_rgba(47,96,165,.12)]"><BookOpenCheck className="h-12 w-12" /></div><h3 className="relative z-10 mt-7 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Modul sedang disiapkan</h3><p className="relative z-10 mt-2 text-base text-[color:var(--hx-607596)]">Admin belum menerbitkan modul tryout.</p></div>

  return <div className="mt-6 space-y-6">{TRYOUT_CATEGORIES.map((category) => {
    const categoryExams = exams.filter((exam) => exam.category === category)
    if (!categoryExams.length) return null
    return <section key={category} className="rounded-[26px] border border-[color:var(--hx-cfe0f6)] bg-white p-5 shadow-[0_10px_32px_rgba(37,77,134,.05)] sm:p-7"><div className="border-b border-[color:var(--hx-e8eff8)] pb-4"><p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Kategori test</p><h3 className="mt-1 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">{category}</h3><p className="mt-1 text-sm text-[color:var(--hx-607596)]">Pilih modul, lalu kerjakan section secara berurutan.</p></div><div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{categoryExams.map((exam) => {
      const unlocked = unlockedIds.has(exam.id)
      const accessInfo = activeAccessMap?.get(exam.id)
      const simPhase = getSimulationPhase({
        mode: exam.mode,
        simulationOpensAt: exam.simulationOpensAt,
        simulationClosesAt: exam.simulationClosesAt,
      })
      const isSimulation = exam.mode === 'simulation'
      const accessLabel = exam.accessType === 'free'
        ? 'Gratis'
        : exam.accessType === 'premium' && hasLangkahGo
          ? 'Termasuk Langkah Go'
          : exam.accessType === 'premium'
            ? 'Premium'
            : 'Eksklusif'
      return <article key={exam.id} className="flex flex-col rounded-[22px] border border-[color:var(--hx-dce8f8)] bg-white p-5 shadow-[0_8px_26px_rgba(37,77,134,.045)]"><div className="flex items-start justify-between gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[color:var(--hx-eaf3ff)] text-[color:var(--hx-1764ee)]"><BookOpenCheck className="h-5 w-5" /></span><div className="text-right">{exam.promotionActive && !unlocked && <p className="mb-1 text-[10px] font-bold text-[color:var(--hx-8a9ab0)] line-through">{exam.listCreditPrice} Kredit</p>}<span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold ${unlocked ? 'bg-emerald-50 text-emerald-700' : exam.accessType === 'premium' && hasLangkahGo ? 'bg-blue-50 text-blue-700' : exam.promotionActive ? 'bg-amber-50 text-amber-700' : 'bg-[color:var(--hx-f2f6fc)] text-[color:var(--hx-607596)]'}`}>{unlocked ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : exam.accessType === 'premium' && hasLangkahGo ? <Crown className="h-3.5 w-3.5 shrink-0" /> : <LockKeyhole className="h-3.5 w-3.5 shrink-0" />}{unlocked ? formatUnlockedSource(exam, accessInfo) : accessLabel}</span></div></div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-[.13em] text-brand-600">{exam.category}</p>
        {isSimulation && (
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${simPhase === 'open' ? 'bg-emerald-50 text-emerald-700' : simPhase === 'upcoming' ? 'bg-amber-50 text-amber-800' : 'bg-[color:var(--hx-edf4ff)] text-brand-700'}`}>
            Simulasi · {simPhase === 'open' ? 'Dibuka' : simPhase === 'upcoming' ? 'Akan dibuka' : 'Selesai'}
          </span>
        )}
      </div>
      <h4 className="mt-2 text-lg font-extrabold leading-snug text-[color:var(--hx-091b4a)]">{exam.title}</h4><p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">{exam.description}</p>
      {!unlocked && exam.accessType !== 'free' && (
        <div className="mt-3 space-y-1.5 rounded-xl border border-[color:var(--hx-e3ecf9)] bg-[color:var(--hx-f8fbff)] px-3.5 py-2.5 text-xs font-semibold text-[color:var(--hx-304967)]">
          {exam.accessType === 'premium' && (
            <p className="flex items-center gap-1.5 text-[color:var(--hx-1764ee)]">
              <Crown className="h-3.5 w-3.5 shrink-0" />
              Termasuk Langkah Go · akses selama paket aktif
            </p>
          )}
          <p className="flex items-center gap-1.5">
            <Coins className="h-3.5 w-3.5 shrink-0 text-[color:var(--hx-4f6d9a)]" />
            <span>
              Beli permanen ·{' '}
              {exam.promotionActive && (
                <del className="mr-1 font-normal text-[color:var(--hx-8a9ab0)]">{exam.listCreditPrice} Kredit</del>
              )}
              {exam.creditPrice} Kredit
            </span>
          </p>
        </div>
      )}
      {isSimulation && exam.simulationOpensAt && exam.simulationClosesAt && (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-[color:var(--hx-f4f8ff)] px-3 py-2 text-[11px] font-semibold leading-4 text-[color:var(--hx-405778)]">
          <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--hx-1764ee)]" />
          <span>{formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}</span>
        </p>
      )}
      <div className="mt-4 rounded-xl bg-[color:var(--hx-f7faff)] p-3"><p className="text-[10px] font-extrabold uppercase tracking-[.1em] text-[color:var(--hx-7184a1)]">Section</p><div className="mt-2 space-y-1.5">{exam.sections.map((section, index) => <div key={section.id} className="flex justify-between gap-3 text-xs"><span className="font-bold text-[color:var(--hx-304967)]">{index + 1}. {section.title}</span><span className="shrink-0 text-[color:var(--hx-7184a1)]">{section.questions.length} soal</span></div>)}</div></div><div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[color:var(--hx-edf2f8)] pt-4 text-xs font-semibold text-[color:var(--hx-7184a1)]"><span className="inline-flex items-center gap-1.5"><FileQuestion className="h-4 w-4" />{exam.questionCount} soal</span><span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" />{exam.durationMinutes} menit</span><span>{isSimulation && (simPhase === 'upcoming' || simPhase === 'open') ? '1 kali selama simulasi' : exam.attemptLimit === null ? 'Percobaan tanpa batas' : `${exam.attemptLimit} kesempatan`}</span></div>
      <div className="mt-5 flex flex-col gap-2">
        <Link href={`/dashboard/tryout/${exam.slug}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-5 text-sm font-extrabold text-white">{unlocked ? 'Kerjakan atau lanjutkan' : exam.accessType === 'premium' && hasLangkahGo ? 'Gunakan Langkah Go' : 'Lihat & buka modul'} <ArrowRight className="h-4 w-4" /></Link>
        {isSimulation && (
          <Link href={`/dashboard/tryout/${exam.slug}/peringkat`} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[color:var(--hx-bfd3f1)] px-4 text-xs font-extrabold text-[color:var(--hx-1764ee)] hover:bg-[color:var(--hx-f4f8ff)]">
            <Trophy className="h-3.5 w-3.5" />
            Lihat peringkat simulasi
          </Link>
        )}
      </div></article>
    })}</div></section>
  })}</div>
}

export function TryoutAttemptHistory({ attempts }: { attempts: Array<{ id: string; slug: string; title: string; attemptNumber: number; isRanked?: boolean; reviewLocked?: boolean; status: 'in_progress' | 'completed'; score: number | null; points?: number | null; maxPoints?: number | null; updatedAt: string }> }) {
  if (!attempts.length) return null
  return <section className="mt-8 rounded-[26px] border border-[color:var(--hx-cfe0f6)] bg-white p-5 shadow-[0_10px_32px_rgba(37,77,134,.05)] sm:p-7">
    <div><p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Riwayat pengerjaan</p><h2 className="mt-1 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Percobaan terakhirmu</h2></div>
    <div className="mt-5 divide-y divide-[color:var(--hx-e8eff8)]">{attempts.map((attempt) => <div key={attempt.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-extrabold text-[color:var(--hx-18345f)]">{attempt.title}</h3>
          {attempt.isRanked && (
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand-700">
              Simulasi
            </span>
          )}
          {attempt.reviewLocked && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              Pembahasan terkunci
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Percobaan {attempt.attemptNumber} · {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(attempt.updatedAt))}</p>
      </div>
      <div className="flex items-center gap-3"><span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${attempt.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>{attempt.status === 'completed' ? (attempt.points != null && attempt.maxPoints != null ? `${attempt.points}/${attempt.maxPoints}` : `Nilai ${attempt.score ?? 'Profil'}`) : 'Belum selesai'}</span><Link href={`/dashboard/tryout/${attempt.slug}?attempt=${attempt.id}`} className="rounded-xl border border-[color:var(--hx-bfd3f1)] px-4 py-2 text-xs font-extrabold text-[color:var(--hx-1764ee)]">{attempt.status === 'completed' ? 'Lihat hasil' : 'Lanjutkan'}</Link></div>
    </div>)}</div>
  </section>
}
