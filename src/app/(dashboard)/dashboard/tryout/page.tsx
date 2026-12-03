// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenCheck, Coins } from '@/components/ui/theme-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { requireUser } from '@/features/auth/server'
import { getActiveLangkahGoExpiry, listActiveTryoutAccessMap, listUnlockedTryoutIds } from '@/features/tryouts/access.service'
import { listPublishedTryouts } from '@/features/tryouts/service'
import { DashboardTryoutCatalog, TryoutAttemptHistory } from '@/features/tryouts/components/DashboardTryoutCatalog'
import { listUserTryoutAttempts } from '@/features/tryouts/attempt.service'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

export default async function DashboardTryoutPage() {
  const user = await requireUser('/dashboard/tryout')
  const [exams, unlockedIds, activeAccessMap, credits, attempts, langkahGoExpiry] = await Promise.all([
    listPublishedTryouts(),
    listUnlockedTryoutIds(user.id),
    listActiveTryoutAccessMap(user.id),
    getCreditSummary(user.id),
    listUserTryoutAttempts(user.id),
    getActiveLangkahGoExpiry(user.id),
  ])

  return <div className="mx-auto max-w-[1440px] pb-4">
    <DashboardHero
      eyebrowIcon={<BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
      eyebrow="Tryout & Psikotes Langkah Karier"
      title="Tryout & Psikotes"
      description="Latih kemampuan CPNS, BUMN, psikotes, numerik, dan penalaran. Buka satu modul lalu kerjakan seluruh section di dalamnya."
      quote="Latihan rutin melatih kecepatan, ketelitian, dan percaya diri!"
      illustration={{
        src: '/images/illustrations/tryout-hero-soft.png',
        alt: 'Ilustrasi papan soal, buku, jam, dan pensil untuk latihan tryout',
        width: 960,
        height: 640,
      }}
    >
      <div className="mt-4 inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-brand-200 bg-white/95 px-4 text-sm font-bold text-[color:var(--hx-091b4a)] shadow-2xs">
        <Coins className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <span>Kredit tersedia:</span>
        <strong className="text-base text-brand-600">{credits.totalCredits}</strong>
      </div>
    </DashboardHero>

    <div className="mt-9 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-[color:var(--hx-1764ee)]">Modul tersedia</p><h2 className="mt-2 text-3xl font-extrabold tracking-[-.025em] text-[color:var(--hx-091b4a)]">Pilih latihanmu</h2></div>
      <p className="text-base text-[color:var(--hx-607596)]">Gratis, termasuk Langkah Go, atau beli permanen dengan Kredit</p>
    </div>
    <DashboardTryoutCatalog exams={exams} unlockedIds={unlockedIds} activeAccessMap={activeAccessMap} hasLangkahGo={Boolean(langkahGoExpiry)} />
    <TryoutAttemptHistory attempts={attempts} />
  </div>
}
