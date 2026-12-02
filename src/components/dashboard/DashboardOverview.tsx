import Image from 'next/image'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import type { ComponentType, ReactNode } from 'react'
import { ArrowRightIcon, FlameIcon, HomeIcon } from 'lucide-react'
import { buttonVariants } from '@/components/ui'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BookOpenCheckIcon,
  BriefcaseBusinessIcon,
  Clock3Icon,
  CoinsIcon,
  CompassIcon,
  CrownIcon,
  FilePenLineIcon,
  GraduationCapIcon,
  LibraryBigIcon,
  SparklesIcon,
} from '@/components/ui/theme-icons'
import { cn } from '@/lib/utils'
import { HALLOWEEN_ASSETS } from './halloween-assets'
import { HalloweenBannerDecor, HalloweenWebCorner } from './halloween-decor'
import type { FocusOverviewResponse } from '@/features/todos/components/TodoCard'
import { DashboardTipsCarousel } from './DashboardTipsCarousel'
import { complaintFormUrl, instagramUrl } from '@/lib/site-contact'
import { getAnalysisCreditsPerReport } from '@/features/wallet/lib/config'
import { type ApplicationPipeline, type PrimaryAction, type ScoreTrend, type TimeOfDay, type UserActivityItem, type UserActivityKind } from './dashboard-summary'

// Fokus Hari Ini dimuat dinamis dengan skeleton ringan.
const TodoCard = dynamic(
  () => import('@/features/todos/components/TodoCard').then((mod) => mod.TodoCard),
  {
    loading: () => (
      <section className="overflow-hidden rounded-[20px] border border-line bg-surface p-5" aria-label="Fokus hari ini">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="h-5 w-32 animate-pulse rounded bg-page" />
            <div className="h-3.5 w-28 animate-pulse rounded bg-page" />
          </div>
          <div className="h-4 w-20 animate-pulse rounded bg-page" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-24 animate-pulse rounded-xl bg-page" />
          <div className="h-10 animate-pulse rounded-xl bg-page" />
          <div className="h-10 animate-pulse rounded-xl bg-page" />
        </div>
      </section>
    ),
  },
)

export interface DashboardTryoutSummary {
  attemptId: string
  examSlug: string
  examTitle: string
  status: 'in_progress' | 'completed'
  score: number | null
  points: number | null
  maxPoints: number | null
  passed: boolean | null
}

export interface DashboardCourseSummary {
  title: string
  href: string
  percent: number
  doneLessons: number
  totalLessons: number
}

export type DashboardAnalysisStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'neutral'

export interface DashboardOverviewProps {
  displayName: string
  timeOfDay: TimeOfDay
  credits: number | null
  goPass?: { active: boolean; validUntil: string | null }
  focusOverview?: FocusOverviewResponse | null
  primaryAction: PrimaryAction | null
  scoreTrend: ScoreTrend | null
  sentApplications: number | null
  activeApplications: number | null
  interviewApplications?: number | null
  applicationPipeline: ApplicationPipeline | null
  latestTryout?: DashboardTryoutSummary | null
  course: DashboardCourseSummary | null
  resumeCount: number | null
  startHref: string
  resumeAnalysis: boolean
  featuredAnalysis: { id: string; title: string; date: string; score: number | null } | null
  recentActivities?: UserActivityItem[]
  analyses?: { id: string; title: string; date: string; score: number | null; status: string; statusTone: DashboardAnalysisStatus }[]
}

const activityKindIcon: Record<UserActivityKind, ComponentType<{ className?: string }>> = {
  analysis: SparklesIcon,
  resume: FilePenLineIcon,
  tryout: BookOpenCheckIcon,
  application: BriefcaseBusinessIcon,
  course: LibraryBigIcon,
}

function wibCalendarDayNumber(date: Date): number {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
  const [year, month, day] = key.split('-').map(Number)
  return Date.UTC(year!, (month! - 1), day!) / 86_400_000
}

function formatWibDate(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(value))
}

function ProgressCard({ title, href, icon: Icon, children, footer }: {
  title: string
  href: string
  icon: ComponentType<{ className?: string }>
  children: ReactNode
  footer: string
}) {
  return (
    <Link href={href} className="group flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-5 transition hover:border-brand-200 hover:shadow-sm">
      <div className="flex items-center gap-3">
        <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
        <h3 className="min-w-0 flex-1 truncate text-sm font-extrabold text-heading">{title}</h3>
        <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
      </div>
      <div className="mt-4 flex-1">{children}</div>
      <p className="mt-3 truncate text-xs text-muted">{footer}</p>
    </Link>
  )
}

const progressGridClass: Record<number, string> = {
  1: 'grid gap-3',
  2: 'grid gap-3 sm:grid-cols-2',
  3: 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3',
  4: 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4',
}

export function DashboardOverview(props: DashboardOverviewProps) {
  const { displayName, goPass, focusOverview, primaryAction } = props
  const creditsPerReport = getAnalysisCreditsPerReport()
  const creditsLabel = props.credits === null ? '—' : props.credits.toLocaleString('id-ID')

  const now = new Date()
  const goExpiryDate = goPass?.active && goPass.validUntil ? new Date(goPass.validUntil) : null
  const goActive = Boolean(goExpiryDate && goExpiryDate.getTime() > now.getTime())
  const daysLeftWib = goExpiryDate ? wibCalendarDayNumber(goExpiryDate) - wibCalendarDayNumber(now) : null
  const goExpiringSoon = Boolean(goActive && daysLeftWib !== null && daysLeftWib <= 3)
  const goExpiryLabel = goActive && goPass?.validUntil ? `${formatWibDate(goPass.validUntil)} WIB` : null

  const streakDays = focusOverview?.streak.days ?? 0
  const openTodoCount = focusOverview ? Math.max(0, focusOverview.progress.total - focusOverview.progress.completed) : 0

  const latestAnalysis = props.featuredAnalysis
  const activityFeed = props.recentActivities ?? []
  const isNewUser = latestAnalysis === null
    && props.applicationPipeline === null
    && !props.latestTryout
    && !props.course
    && (props.resumeCount === null || props.resumeCount === 0)

  const bannerSubtitle = focusOverview && focusOverview.progress.total > 0 && openTodoCount === 0
    ? 'Semua target fokus hari ini beres. Tetap pantau progres dan lanjutkan langkah kariermu.'
    : openTodoCount > 0
      ? `Ada ${openTodoCount} target fokus hari ini yang menunggu diselesaikan.`
      : isNewUser
        ? 'Mulai langkah pertamamu: rapikan CV, cek skor ATS, atau coba latihan tryout.'
        : 'Pantau progres, target harian, dan langkah kariermu hari ini.'

  const tryout = props.latestTryout ?? null

  // Kartu kemajuan hanya tampil bila ada datanya.
  const progressCards: ReactNode[] = []
  if (props.applicationPipeline) {
    const pipeline = props.applicationPipeline
    const steps = [
      { label: 'Dikirim', value: pipeline.applied },
      { label: 'Tes', value: pipeline.assessment },
      { label: 'Interview', value: pipeline.interview },
      { label: 'Offer', value: pipeline.offer },
    ]
    progressCards.push(
      <ProgressCard key="lamaran" title="Lamaran" href="/dashboard/lamaran" icon={BriefcaseBusinessIcon} footer={`${pipeline.sent} lamaran terkirim · ${props.activeApplications ?? 0} masih aktif`}>
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Tahapan lamaran">
          {steps.map((step) => (
            <li key={step.label} className={`rounded-xl px-2 py-2 text-center ${step.value > 0 ? 'bg-brand-50' : 'bg-page'}`}>
              <span className={`block text-lg font-extrabold tabular-nums leading-none ${step.value > 0 ? 'text-brand-700' : 'text-muted'}`}>{step.value}</span>
              <span className="mt-1 block truncate text-[10px] font-semibold text-muted">{step.label}</span>
            </li>
          ))}
        </ol>
      </ProgressCard>,
    )
  }
  if (tryout) {
    const tryoutHref = `/dashboard/tryout/${tryout.examSlug}?attempt=${tryout.attemptId}`
    const tryoutValue = tryout.status === 'in_progress'
      ? 'Berlangsung'
      : tryout.points !== null && tryout.maxPoints !== null
        ? `${tryout.points}/${tryout.maxPoints}`
        : tryout.score !== null
          ? `${tryout.score}/100`
          : 'Selesai'
    progressCards.push(
      <ProgressCard key="tryout" title="Tryout terakhir" href={tryoutHref} icon={BookOpenCheckIcon} footer={tryout.examTitle}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-2xl font-extrabold tabular-nums tracking-tight text-heading">{tryoutValue}</span>
          {tryout.status === 'completed' && tryout.passed !== null && (
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tryout.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {tryout.passed ? 'Lulus' : 'Belum lulus'}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-muted">{tryout.status === 'in_progress' ? 'Lanjutkan sebelum waktunya habis' : 'Lihat hasil dan pembahasan'}</p>
      </ProgressCard>,
    )
  }
  if (props.course) {
    const course = props.course
    progressCards.push(
      <ProgressCard key="kelas" title="Kelas" href={course.href} icon={LibraryBigIcon} footer={course.title}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-extrabold tabular-nums tracking-tight text-heading">{course.percent}%</span>
          <span className="text-xs text-muted">{course.doneLessons}/{course.totalLessons} materi</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-page" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={course.percent} aria-label="Progres kelas">
          <div className="lk-glow h-full rounded-full bg-brand-600" style={{ width: `${course.percent}%` }} />
        </div>
      </ProgressCard>,
    )
  }

  return <div className="mx-auto max-w-[1440px]">
    {/* 1. Sapaan + ilustrasi */}
    <header
      aria-label="Status akun"
      className="dash-hero relative min-h-[148px] overflow-hidden rounded-[20px] border px-6 py-5 lg:pr-[420px]"
    >
      <HalloweenBannerDecor />
      <div className="relative z-10 max-w-[720px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] text-brand-600">
            <HomeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            Dashboard Langkah Karier
          </p>
          {streakDays > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 shadow-2xs">
              <FlameIcon className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {streakDays} hari
            </span>
          )}
        </div>
        <h1 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-tight text-heading sm:text-3xl">
          Selamat {props.timeOfDay}, {displayName}
        </h1>
        <p className="mt-2 max-w-xl text-xs leading-5 text-muted sm:text-sm sm:leading-6">
          {bannerSubtitle}
        </p>
      </div>

      <p className="dashboard-handwriting absolute right-[250px] top-6 z-10 hidden max-w-[140px] -rotate-6 text-center text-base leading-5 text-brand-700 xl:block">
        Langkah konsisten hari ini membuka peluang karier impianmu!
      </p>

      <Image
        src="/images/illustrations/dashboard-welcome-soft.webp"
        alt=""
        width={640}
        height={440}
        priority
        unoptimized
        className={cn(
          'pointer-events-none absolute inset-y-0 right-2 hidden h-full w-[250px] object-contain py-1.5 lg:block',
          HALLOWEEN_ASSETS.welcome ? 'halloween:hidden!' : 'halloween:opacity-85 halloween:saturate-75',
        )}
      />
      {HALLOWEEN_ASSETS.welcome && (
        <Image
          src={`${HALLOWEEN_ASSETS.welcome}?v=2`}
          alt=""
          width={640}
          height={440}
          unoptimized
          className="pointer-events-none absolute inset-y-0 right-2 hidden h-full w-[250px] object-contain py-1.5 halloween:lg:block"
        />
      )}
    </header>

    {/* 2. Satu langkah berikutnya yang paling penting */}
    {primaryAction && (
      <section aria-label="Langkah berikutnya" className="relative mt-4 flex flex-col gap-4 overflow-hidden rounded-[20px] border border-brand-200 bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <HalloweenWebCorner />
        <div className="relative flex min-w-0 items-center gap-3">
          <span className="icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><CompassIcon className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Langkah berikutnya</p>
            <h2 className="mt-0.5 text-base font-extrabold text-heading" title={primaryAction.title}>{primaryAction.title}</h2>
            <p className="mt-0.5 text-xs leading-5 text-muted">{primaryAction.description}</p>
          </div>
        </div>
        <Link href={primaryAction.href} className={`${buttonVariants({ variant: 'primary' })} shrink-0`}>
          {primaryAction.ctaLabel}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </section>
    )}

    {/* 3. Akses cepat fitur utama */}
    <section className="mt-4" aria-labelledby="dashboard-quick-access-title">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Jelajahi fitur</span>
          <h2 id="dashboard-quick-access-title" className="text-sm font-extrabold text-heading sm:text-base">Apa yang ingin kamu kerjakan?</h2>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { href: '/dashboard/analisis-baru', title: 'Analisis CV AI', description: 'Cek skor ATS & saran perbaikan CV', icon: SparklesIcon },
          { href: '/dashboard/buat-cv', title: 'Buat CV Profesional', description: 'Susun CV rapi dengan template siap pakai', icon: FilePenLineIcon },
          { href: '/dashboard/kelas', title: 'Kelas Persiapan', description: 'Belajar materi & kuis persiapan karier', icon: LibraryBigIcon },
          { href: '/dashboard/tryout', title: 'Tryout & Psikotes', description: 'Latihan soal SKD CPNS, BUMN & psikotes', icon: BookOpenCheckIcon },
          { href: '/dashboard/bootcamp', title: 'Bootcamp & Pelatihan', description: 'Program intensif persiapan karier', icon: GraduationCapIcon },
        ].map(({ href, title, description, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3 transition hover:border-brand-200 hover:shadow-sm"
          >
            <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-heading">{title}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">{description}</span>
            </span>
            <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
          </Link>
        ))}
      </div>
    </section>

    {isNewUser && (
      <section className="mt-4 overflow-hidden rounded-[20px] border border-line bg-surface shadow-sm" aria-labelledby="getting-started-title">
        <div className="border-b border-line bg-gradient-to-r from-brand-50 via-surface to-surface px-5 py-4 sm:px-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Mulai dari sini</p>
          <h2 id="getting-started-title" className="mt-1 text-lg font-extrabold text-heading">Bangun kesiapan kariermu dalam 3 langkah</h2>
          <p className="mt-1 text-xs leading-5 text-muted">Kamu tidak harus menyelesaikan semuanya sekaligus. Mulai dari langkah yang paling relevan hari ini.</p>
        </div>
        <div className="grid gap-px bg-line md:grid-cols-3">
          {[
            { step: '01', title: 'Siapkan CV', description: 'Buat CV baru atau rapikan versi yang sudah kamu punya.', href: '/dashboard/buat-cv', cta: 'Buat CV', icon: FilePenLineIcon },
            { step: '02', title: 'Kenali kekuatan CV', description: 'Dapatkan skor dan saran perbaikan yang bisa langsung diterapkan.', href: '/dashboard/analisis-baru', cta: 'Analisis CV', icon: SparklesIcon },
            { step: '03', title: 'Latih kesiapan seleksi', description: 'Mulai latihan tryout dan psikotes sesuai target kariermu.', href: '/dashboard/tryout', cta: 'Lihat tryout', icon: BookOpenCheckIcon },
          ].map(({ step, title, description, href, cta, icon: Icon }) => (
            <article key={step} className="group bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="icon-tile grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
                <span className="text-xs font-extrabold tabular-nums text-brand-300">{step}</span>
              </div>
              <h3 className="mt-4 text-sm font-extrabold text-heading">{title}</h3>
              <p className="mt-1.5 min-h-10 text-xs leading-5 text-muted">{description}</p>
              <Link href={href} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline">
                {cta}<ArrowRightIcon className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </Link>
            </article>
          ))}
        </div>
      </section>
    )}

    {/* 3. Riwayat Aktivitas Pengguna (Timeline Style) + Saldo & Tips */}
    <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)]">
      <section className="flex min-w-0 flex-col" aria-label="Riwayat aktivitas">
        <article className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-heading">Riwayat Pengguna</h2>
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold text-brand-700">Timeline</span>
              </div>
              <p className="mt-0.5 text-xs text-muted">Aktivitas dan pembaruan terakhir lintas fitur kariermu.</p>
            </div>
            <Link href="/dashboard/riwayat" className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
              Semua riwayat CV <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activityFeed.length === 0 ? (
            <div className="relative mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-brand-200 bg-page/40 p-6 text-center">
              <span className="icon-tile mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <Clock3Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-heading">Belum Ada Riwayat Aktivitas</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
                Mulai langkah pertamamu dengan analisis CV atau buat CV baru. Progresmu akan tercatat otomatis di sini.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/dashboard/analisis-baru" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
                  Mulai Analisis CV
                </Link>
                <Link href="/dashboard/buat-cv" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                  Buat CV Baru
                </Link>
              </div>
            </div>
          ) : (
            <div className="relative mt-4 flex flex-1 flex-col justify-center">
              {activityFeed.length > 1 && (
                <div
                  className="pointer-events-none absolute bottom-5 left-[19px] top-4 w-0.5 bg-gradient-to-b from-brand-300 via-brand-200 to-transparent"
                  aria-hidden="true"
                />
              )}

              <ol className="relative space-y-2.5" aria-label="Timeline aktivitas pengguna">
                {activityFeed.map((item) => {
                  const Icon = activityKindIcon[item.kind]
                  return (
                    <li key={item.id} className="group relative flex items-start gap-3.5">
                      <span className="icon-tile relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-surface bg-brand-50 text-brand-600 shadow-2xs transition group-hover:bg-brand-600 group-hover:text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>

                      <Link
                        href={item.href}
                        className="group/card min-w-0 flex-1 rounded-2xl border border-line bg-page/40 p-3 transition hover:border-brand-200 hover:bg-surface hover:shadow-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-brand-700">{item.subtitle}</span>
                          <span className="text-[10px] font-semibold text-muted">{item.dateLabel}</span>
                        </div>

                        <p className="mt-1 truncate text-sm font-bold text-heading" title={item.title}>
                          {item.title}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/60 pt-2 text-xs">
                          <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-body shadow-2xs">
                            {item.badge}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-brand-700 group-hover/card:underline">
                            {item.ctaLabel}
                            <ArrowRightIcon className="h-3 w-3 transition group-hover/card:translate-x-0.5" aria-hidden="true" />
                          </span>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </article>
      </section>

      <div className="flex min-w-0 flex-col gap-4 xl:h-full">
        <section aria-label="Saldo kredit dan paket" className="overflow-hidden rounded-[20px] border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-heading">Saldo &amp; Paket</h2>
            <Link href="/dashboard/saldo" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              Kelola saldo <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            <Link
              href="/dashboard/saldo"
              className="group flex items-center gap-3 rounded-2xl border border-line bg-page/50 p-3.5 transition hover:border-brand-200 hover:bg-surface"
            >
              <span className="icon-tile grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <CoinsIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-[.08em] text-muted">Saldo Kredit</span>
                <span className="mt-0.5 block text-base font-extrabold tabular-nums text-heading">{creditsLabel} Kredit</span>
                <span className="block text-[11px] text-muted">{creditsPerReport} kredit per analisis CV</span>
              </span>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
            </Link>

            <div
              className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3.5 ${
                goExpiringSoon
                  ? 'border-amber-200 bg-amber-50/70'
                  : goActive
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-line bg-page/50'
              }`}
            >
              <span className={`icon-tile grid h-10 w-10 shrink-0 place-items-center rounded-xl ${goExpiringSoon ? 'bg-amber-100 text-amber-700' : goActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-600'}`}>
                <CrownIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-[.08em] text-muted">Langkah Go</span>
                <span className={`mt-0.5 block text-xs font-extrabold ${goExpiringSoon ? 'text-amber-900' : goActive ? 'text-emerald-800' : 'text-heading'}`}>
                  {goActive && goExpiryLabel ? `Aktif s.d. ${goExpiryLabel}` : 'Belum aktif'}
                </span>
              </div>
              {!goActive ? (
                <Link href="/dashboard/saldo#paket-langkah-go" className={`${buttonVariants({ size: 'sm' })} shrink-0`}>
                  Aktifkan Go
                </Link>
              ) : goExpiringSoon ? (
                <Link href="/dashboard/saldo#paket-langkah-go" className="inline-flex h-8 shrink-0 items-center justify-center rounded-xl bg-amber-600 px-3 text-xs font-bold text-white transition hover:bg-amber-700">
                  Perpanjang
                </Link>
              ) : (
                <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                  Aktif
                </span>
              )}
            </div>
          </div>
        </section>

        <DashboardTipsCarousel />
      </div>
    </div>

    {/* 4. Fokus Hari Ini (lebar penuh) */}
    <section id="fokus-hari-ini" className="mt-6 scroll-mt-20" aria-label="Fokus hari ini">
      <TodoCard initialOverview={focusOverview ?? undefined} />
    </section>

    {/* 5. Kemajuan (hanya kartu yang punya data) */}
    {progressCards.length > 0 && (
      <section className="mt-6" aria-labelledby="dashboard-progress-title">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-brand-600">Perkembanganmu</p>
            <h2 id="dashboard-progress-title" className="mt-1 text-lg font-extrabold text-heading">Semua progres dalam satu pandangan</h2>
          </div>
          <p className="text-xs text-muted">Buka kartu untuk melihat detailnya.</p>
        </div>
        <div className={progressGridClass[progressCards.length] ?? progressGridClass[4]}>{progressCards}</div>
      </section>
    )}

    {/* Footer tipis & rata tengah (dipertahankan karena diwajibkan tests/site-contact.test.ts) */}
    <footer className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-center text-[11px] text-muted">
      <p>© {new Date().getFullYear()} Langkah Karier.</p>
      <Link href="/#tentang" className="hover:text-brand-700">Tentang Kami</Link>
      <a href={complaintFormUrl} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700">Form Pengaduan &amp; Kendala</a>
      <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700">Instagram</a>
    </footer>
  </div>
}
