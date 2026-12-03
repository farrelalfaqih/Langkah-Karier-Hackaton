import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Users } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  Award,
  CalendarClock,
  Clock3,
  ShieldCheck,
  Trophy,
} from '@/components/ui/theme-icons'

import { requireUser } from '@/features/auth/server'
import { getTryoutLeaderboard } from '@/features/tryouts/leaderboard.service'
import { formatWibDateTime } from '@/features/tryouts/simulation'
import { SKD_TOPIC_ORDER } from '@/features/tryouts/skd-validation'

function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  if (hours > 0) {
    return `${hours}j ${minutes}m ${seconds}d`
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}d`
  }
  return `${seconds}d`
}

export default async function TryoutLeaderboardPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const user = await requireUser(`/dashboard/tryout/${slug}/peringkat`)
  const data = await getTryoutLeaderboard(slug, user.id)
  if (!data) {
    notFound()
  }

  const isFinal = data.statusLabel === 'Final'
  const myEntry = data.currentUserEntry
  const isTopicSkd = data.exam.isSkd && data.exam.skdPackageType === 'topic'
  const visibleSkdTopics = data.exam.isSkd
    ? (data.exam.skdTopics.length > 0 ? SKD_TOPIC_ORDER.filter((t) => data.exam.skdTopics.includes(t)) : [...SKD_TOPIC_ORDER])
    : []
  const skdTieBreakText = (['tkp', 'tiu', 'twk'] as const)
    .filter((slug) => visibleSkdTopics.includes(slug))
    .map((slug) => slug.toUpperCase())
    .join(', ')

  return (
    <div className="mx-auto max-w-5xl pb-8">
      <Link
        href={`/dashboard/tryout/${data.exam.slug}`}
        className="inline-flex items-center gap-2 text-sm font-extrabold text-[color:var(--hx-1764ee)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke modul tryout
      </Link>

      <header className="mt-5 rounded-[26px] border border-[color:var(--hx-cfe0f6)] bg-white p-6 shadow-[0_10px_32px_rgba(37,77,134,.05)] sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-extrabold uppercase tracking-[.12em] text-brand-700">
            <Trophy className="h-3.5 w-3.5" />
            Simulasi
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold ${
              isFinal
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            {data.statusLabel}
          </span>
          <span className="text-xs font-bold uppercase tracking-[.12em] text-[color:var(--hx-607596)]">
            {data.exam.category}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[color:var(--hx-091b4a)] sm:text-3xl">
          Peringkat Simulasi: {data.exam.title}
        </h1>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-[color:var(--hx-607596)] sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-brand-600" />
            {data.totalParticipants} peserta menyelesaikan
          </span>
          {data.exam.simulationOpensAt && data.exam.simulationClosesAt && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4 text-brand-600" />
              {formatWibDateTime(data.exam.simulationOpensAt)} – {formatWibDateTime(data.exam.simulationClosesAt)}
            </span>
          )}
        </div>

        {!isFinal && (
          <p className="mt-3 text-xs leading-5 text-[color:var(--hx-607596)]">
            Peringkat bersifat sementara selama periode simulasi masih berlangsung atau peserta yang mulai sebelum penutupan masih menyelesaikan timer
            {data.finalAt ? ` (final setelah ${formatWibDateTime(data.finalAt)})` : ''}.
          </p>
        )}
      </header>

      <section className="mt-5 rounded-[24px] border border-[color:var(--hx-cfe0f6)] bg-white p-6 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hx-edf2f8)] pb-4">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-brand-600" />
            <h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Peringkatmu</h2>
          </div>
          <Link
            href="/dashboard/profil"
            className="text-xs font-bold text-[color:var(--hx-1764ee)] hover:underline"
          >
            Atur visibilitas &amp; nama samaran di Profil →
          </Link>
        </div>

        {myEntry ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[color:var(--hx-eef5ff)] text-2xl font-extrabold text-[color:var(--hx-1764ee)]">
              #{myEntry.rank}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">{myEntry.displayName}</p>
                {myEntry.passed === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Lulus passing grade
                  </span>
                )}
              </div>
              {data.exam.isSkd ? (
                <p className="mt-1 text-sm font-semibold text-[color:var(--hx-526987)]">
                  {visibleSkdTopics.map((topicSlug) => {
                    const value = topicSlug === 'twk'
                      ? (myEntry.twkPoints ?? 0)
                      : topicSlug === 'tiu'
                        ? (myEntry.tiuPoints ?? 0)
                        : (myEntry.tkpPoints ?? 0)
                    return `${topicSlug.toUpperCase()} ${value}`
                  }).join(' · ')}{' '}
                  ·{' '}
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatDurationSeconds(myEntry.durationSeconds)}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold text-[color:var(--hx-526987)]">
                  Durasi: {formatDurationSeconds(myEntry.durationSeconds)}
                </p>
              )}
              {data.currentUserPercentile !== null && (
                <p className="mt-1.5 text-xs font-bold text-brand-700">
                  Skormu lebih tinggi dari {data.currentUserPercentile}% peserta
                </p>
              )}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-bold uppercase tracking-wider text-[color:var(--hx-7184a1)]">
                {data.exam.isSkd ? 'Total Poin' : 'Nilai'}
              </p>
              <p className="mt-0.5 text-3xl font-extrabold text-[color:var(--hx-091b4a)]">
                {data.exam.isSkd
                  ? `${myEntry.points ?? 0}${myEntry.maxPoints != null ? `/${myEntry.maxPoints}` : ''}`
                  : (myEntry.score ?? '—')}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[color:var(--hx-607596)]">
              Kamu belum memiliki hasil simulasi yang masuk peringkat untuk modul ini.
            </p>
            {data.phase === 'open' && (
              <Link
                href={`/dashboard/tryout/${data.exam.slug}`}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-1764ee)] px-4 py-2.5 text-xs font-extrabold text-white"
              >
                Kerjakan Simulasi
              </Link>
            )}
          </div>
        )}

        <p className="mt-4 flex items-start gap-2 rounded-xl bg-[color:var(--hx-f6f9fe)] px-4 py-3 text-xs leading-5 text-[color:var(--hx-607596)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span>
            {data.currentUserVisible
              ? `Namamu ditampilkan di leaderboard sebagai "${data.currentUserAlias ?? 'Peserta'}". `
              : 'Namamu saat ini ditampilkan sebagai "Peserta anonim" agar privasimu tetap terjaga. '}
            Kamu dapat mengubah pengaturan ini kapan saja lewat menu Profil.
          </span>
        </p>
      </section>

      <section className="mt-5 overflow-hidden rounded-[24px] border border-[color:var(--hx-cfe0f6)] bg-white shadow-sm">
        <div className="border-b border-[color:var(--hx-edf2f8)] px-6 py-5 sm:px-7">
          <h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">10 Besar Peserta</h2>
          <p className="mt-1 text-xs text-[color:var(--hx-607596)]">
            {data.exam.isSkd
              ? `Urutan peringkat SKD: total poin tertinggi${skdTieBreakText ? `, lalu ${skdTieBreakText}` : ''}, dan waktu pengerjaan tercepat.`
              : 'Urutan peringkat: nilai tertinggi lalu waktu pengerjaan tercepat.'}
          </p>
        </div>

        {data.topEntries.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[color:var(--hx-607596)]">
            Belum ada peserta yang menyelesaikan simulasi ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[color:var(--hx-e8eff8)] bg-[color:var(--hx-f7faff)] text-[11px] font-extrabold uppercase tracking-[.1em] text-[color:var(--hx-607596)]">
                  <th className="px-5 py-3.5">Peringkat</th>
                  <th className="px-5 py-3.5">Peserta</th>
                  {data.exam.isSkd ? (
                    <>
                      <th className="px-4 py-3.5 text-right">Total</th>
                      {visibleSkdTopics.map((topicSlug) => (
                        <th key={topicSlug} className="px-4 py-3.5 text-right">{topicSlug.toUpperCase()}</th>
                      ))}
                    </>
                  ) : (
                    <th className="px-4 py-3.5 text-right">Nilai</th>
                  )}
                  <th className="px-4 py-3.5 text-right">Durasi</th>
                  {!isTopicSkd && <th className="px-5 py-3.5 text-right">Status</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--hx-edf2f8)]">
                {data.topEntries.map((entry) => (
                  <tr
                    key={`${entry.rank}-${entry.userId}`}
                    className={entry.isCurrentUser ? 'bg-[color:var(--hx-eef5ff)]/75 font-bold' : 'hover:bg-[color:var(--hx-fafcff)]'}
                  >
                    <td className="px-5 py-3.5 font-extrabold text-[color:var(--hx-1764ee)]">#{entry.rank}</td>
                    <td className="px-5 py-3.5 text-[color:var(--hx-091b4a)]">
                      <span>{entry.displayName}</span>
                      {entry.isCurrentUser && (
                        <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-extrabold text-brand-700">
                          Kamu
                        </span>
                      )}
                    </td>
                    {data.exam.isSkd ? (
                      <>
                        <td className="px-4 py-3.5 text-right font-extrabold text-[color:var(--hx-091b4a)]">
                          {entry.points ?? 0}
                        </td>
                        {visibleSkdTopics.map((topicSlug) => {
                          const value = topicSlug === 'twk'
                            ? (entry.twkPoints ?? 0)
                            : topicSlug === 'tiu'
                              ? (entry.tiuPoints ?? 0)
                              : (entry.tkpPoints ?? 0)
                          return (
                            <td key={topicSlug} className="px-4 py-3.5 text-right text-[color:var(--hx-526987)]">{value}</td>
                          )
                        })}
                      </>
                    ) : (
                      <td className="px-4 py-3.5 text-right font-extrabold text-[color:var(--hx-091b4a)]">
                        {entry.score ?? '—'}
                      </td>
                    )}
                    <td className="px-4 py-3.5 text-right text-xs font-semibold text-[color:var(--hx-607596)]">
                      {formatDurationSeconds(entry.durationSeconds)}
                    </td>
                    {!isTopicSkd && (
                      <td className="px-5 py-3.5 text-right">
                        {entry.passed === true ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Lulus passing grade
                          </span>
                        ) : entry.passed === false ? (
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            Belum lulus
                          </span>
                        ) : (
                          <span className="text-xs text-[color:var(--hx-7184a1)]">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
