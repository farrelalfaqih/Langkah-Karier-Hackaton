import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CalendarClock, Trophy } from '@/components/ui/theme-icons'

import { requireUser } from '@/features/auth/server'
import { getActiveLangkahGoExpiry, getActiveTryoutAccess, hasTryoutAccess } from '@/features/tryouts/access.service'
import { TryoutRunner } from '@/features/tryouts/components/TryoutRunner'
import { TryoutUnlockCard } from '@/features/tryouts/components/TryoutUnlockCard'
import { getPublishedTryout } from '@/features/tryouts/service'
import { getUserSimulationAttempt, getUserTryoutAttempt } from '@/features/tryouts/attempt.service'
import { formatWibDateTime } from '@/features/tryouts/simulation'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

const accessDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

export default async function DashboardTryoutDetailPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ attempt?: string }> }) {
  const { slug } = await params
  const user = await requireUser(`/dashboard/tryout/${slug}`)
  const exam = await getPublishedTryout(slug)
  if (!exam) notFound()
  const attemptId = (await searchParams).attempt
  const [unlocked, activeAccess, credits, initialAttempt, langkahGoExpiry] = await Promise.all([
    hasTryoutAccess(user.id, exam.id),
    getActiveTryoutAccess(user.id, exam.id),
    getCreditSummary(user.id),
    attemptId
      ? getUserTryoutAttempt(user.id, slug, attemptId)
      : exam.mode === 'simulation'
        ? getUserSimulationAttempt(user.id, slug)
        : null,
    getActiveLangkahGoExpiry(user.id),
  ])

  const accessSourceLabel = unlocked
    ? activeAccess?.priceSource === 'langkah_go' && activeAccess.accessExpiresAt
      ? `Akses dari Langkah Go (sampai ${accessDateFormatter.format(activeAccess.accessExpiresAt)})`
      : exam.accessType === 'free' || activeAccess?.priceSource === 'free'
        ? 'Gratis · Sudah terbuka'
        : 'Sudah dibeli'
    : null

  return <div className="mx-auto max-w-6xl">
    <Link href="/dashboard/tryout" className="inline-flex items-center gap-2 text-sm font-extrabold text-[color:var(--hx-1764ee)]"><ArrowLeft className="h-4 w-4" />Kembali ke daftar modul</Link>
    <header className="mb-7 mt-6">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-extrabold uppercase tracking-[.16em] text-brand-600">{exam.category}</p>
        {exam.mode === 'simulation' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
            <Trophy className="h-3 w-3" />
            Simulasi
          </span>
        )}
        {accessSourceLabel && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-extrabold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {accessSourceLabel}
          </span>
        )}
      </div>
      <h1 className="mt-3 text-3xl font-extrabold tracking-[-.04em] text-[color:var(--hx-091b4a)] sm:text-4xl">{exam.title}</h1>
      <p className="mt-3 max-w-3xl leading-7 text-[color:var(--hx-607596)]">{exam.description}</p>
      {exam.mode === 'simulation' && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-semibold text-[color:var(--hx-607596)]">
          {exam.simulationOpensAt && exam.simulationClosesAt && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--hx-dce8f8)] bg-white px-3 py-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[color:var(--hx-1764ee)]" />
              Jadwal simulasi: {formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}
            </span>
          )}
          <Link
            href={`/dashboard/tryout/${exam.slug}/peringkat`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--hx-bfd3f1)] bg-[color:var(--hx-eef5ff)] px-3 py-1.5 font-extrabold text-[color:var(--hx-1764ee)] hover:bg-[color:var(--hx-e1eeff)]"
          >
            <Trophy className="h-3.5 w-3.5" />
            Lihat peringkat simulasi
          </Link>
        </div>
      )}
    </header>
    {unlocked || initialAttempt ? <TryoutRunner exam={exam} backHref="/dashboard/tryout" initialAttempt={initialAttempt} /> : <TryoutUnlockCard slug={exam.slug} title={exam.title} accessType={exam.accessType} hasLangkahGo={Boolean(langkahGoExpiry)} langkahGoExpiresAt={langkahGoExpiry?.toISOString() ?? null} creditBalance={credits.totalCredits} creditCost={exam.creditPrice} listCreditCost={exam.listCreditPrice} promotionActive={exam.promotionActive} discountEndsAt={exam.discountEndsAt} />}
  </div>
}
