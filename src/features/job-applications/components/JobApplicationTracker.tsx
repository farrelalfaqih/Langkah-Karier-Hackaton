'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRightIcon,
  Building2Icon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  Globe2Icon,
  LoaderCircleIcon,
  MessageSquarePlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Share2Icon,
  XIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CalendarCheckIcon } from '@/components/ui/theme-icons'
import { BarChart3Icon, BriefcaseBusinessIcon, CalendarDaysIcon, CircleXIcon, FileTextIcon, LightbulbIcon, SearchIcon, SendIcon, Trash2Icon, TrophyIcon, UsersIcon } from '@/components/ui/illustrated-icons'
import * as React from 'react'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { ApplicationFormModal } from '@/features/job-applications/components/ApplicationFormModal'
import type {
  JobApplicationItem,
  ResumeDocumentItem,
} from '@/features/job-applications/types'

type TrackerTab =
  | 'all'
  | 'active'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'closed'

const stageLabels: Record<
  JobApplicationItem['stage'],
  string
> = {
  saved: 'Tersimpan',
  applied: 'Sudah Melamar',
  screening: 'Screening',
  assessment: 'Assessment',
  interview: 'Interview',
  offer: 'Offer',
}

const stageClasses: Record<
  JobApplicationItem['stage'],
  string
> = {
  saved: 'bg-slate-100 text-slate-600',
  applied: 'bg-blue-50 text-blue-700',
  screening: 'bg-cyan-50 text-cyan-700',
  assessment: 'bg-violet-50 text-violet-700',
  interview: 'bg-amber-50 text-amber-700',
  offer: 'bg-emerald-50 text-emerald-700',
}

const outcomeMeta: Record<
  Exclude<JobApplicationItem['outcome'], 'active'>,
  {
    label: string
    className: string
  }
> = {
  ghosted: {
    label: 'Tidak Ada Kabar',
    className: 'bg-slate-100 text-slate-600',
  },
  rejected: {
    label: 'Ditolak',
    className: 'bg-red-50 text-red-700',
  },
  accepted: {
    label: 'Diterima',
    className: 'bg-emerald-50 text-emerald-700',
  },
  withdrawn: {
    label: 'Mengundurkan Diri',
    className: 'bg-slate-100 text-slate-600',
  },
}

function applicationStatus(
  application: JobApplicationItem,
) {
  if (application.outcome !== 'active') {
    return outcomeMeta[application.outcome]
  }

  return {
    label: stageLabels[application.stage],
    className: stageClasses[application.stage],
  }
}

function formatDate(
  value: string | null,
) {
  if (!value) return '—'

  return new Date(value).toLocaleDateString(
    'id-ID',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    },
  )
}

function initials(company: string) {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
}

function SourceLogo({
  source,
}: {
  source: string | null
}) {
  const normalized = (source ?? '')
    .trim()
    .toLowerCase()

  if (normalized.includes('linkedin')) {
    return (
      <span
        title="LinkedIn"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--hx-0a66c2)] text-[11px] font-black tracking-[-.08em] text-white shadow-sm"
      >
        in
      </span>
    )
  }

  if (normalized.includes('jobstreet')) {
    return (
      <span
        title="JobStreet"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--hx-143caa)] text-sm font-black text-white shadow-sm"
      >
        J
      </span>
    )
  }

  if (normalized.includes('glints')) {
    return (
      <span
        title="Glints"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--hx-ff6b35)] text-sm font-black text-white shadow-sm"
      >
        G
      </span>
    )
  }

  if (normalized.includes('kalibrr')) {
    return (
      <span
        title="Kalibrr"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--hx-6857d9)] text-sm font-black text-white shadow-sm"
      >
        K
      </span>
    )
  }

  let Icon = BriefcaseBusinessIcon
  let title = source || 'Sumber lowongan'
  let className =
    'bg-slate-100 text-slate-600'

  if (
    normalized.includes('website') ||
    normalized.includes('situs')
  ) {
    Icon = Globe2Icon
    className = 'bg-slate-100 text-slate-600'
  } else if (
    normalized.includes('referral') ||
    normalized.includes('referensi')
  ) {
    Icon = UsersIcon
    className = 'bg-emerald-50 text-emerald-600'
  } else if (
    normalized.includes('job fair') ||
    normalized.includes('career fair')
  ) {
    Icon = Building2Icon
    className = 'bg-amber-50 text-amber-600'
  } else if (
    normalized.includes('media sosial') ||
    normalized.includes('instagram') ||
    normalized.includes('facebook') ||
    normalized.includes('tiktok')
  ) {
    Icon = Share2Icon
    className = 'bg-rose-50 text-rose-600'
  }

  return (
    <span
      title={title}
      className={`icon-tile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-sm ${className}`}
    >
      <Icon className="icon-art h-3.5 w-3.5" />
    </span>
  )
}

function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  accent,
  active = false,
  onClick,
}: {
  label: string
  value: number
  helper: string
  icon: React.ComponentType<{
    className?: string
  }>
  accent: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group relative flex h-full min-h-[164px] w-full flex-col overflow-hidden rounded-[20px] border bg-white p-4 text-left shadow-[0_12px_32px_rgba(31,74,125,.04)] transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_16px_36px_rgba(31,74,125,.09)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 sm:p-5 ${
        active
          ? 'border-brand-400 ring-2 ring-brand-100'
          : 'border-[color:var(--hx-d7e4f4)]'
      }`}
    >
      <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-blue-50/70 to-transparent" />

      <div className="relative flex items-start justify-between gap-2">
        <span
          className={`icon-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent}`}
        >
          <Icon className="icon-art h-6 w-6" />
        </span>

        <ChevronRightIcon className="mt-1 h-4 w-4 shrink-0 text-[color:var(--hx-89a1c3)] transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
      </div>

      <p className="relative mt-3 text-xs font-extrabold leading-5 text-[color:var(--hx-091b4a)] sm:text-sm">
        {label}
      </p>

      <p className="relative mt-1 text-3xl font-black tracking-tight text-[color:var(--hx-0c2360)] sm:text-4xl">
        {value.toLocaleString('id-ID')}
      </p>

      <p className="relative mt-1 text-[11px] leading-4 text-[color:var(--hx-7485a3)]">
        {helper}
      </p>
    </button>
  )
}

export function JobApplicationTracker({
  initialApplications,
  resumeDocuments,
}: {
  initialApplications: JobApplicationItem[]
  resumeDocuments: ResumeDocumentItem[]
}) {
  const router = useRouter()

  const [applications, setApplications] =
    React.useState(initialApplications)

  const [formOpen, setFormOpen] =
    React.useState(false)

  const [editing, setEditing] =
    React.useState<JobApplicationItem | null>(
      null,
    )

  const [query, setQuery] =
    React.useState('')

  const [tab, setTab] =
    React.useState<TrackerTab>('all')

  const [stage, setStage] =
    React.useState('all')

  const [source, setSource] =
    React.useState('all')

  const [sort, setSort] =
    React.useState('updated')

  const [busyId, setBusyId] =
    React.useState<string | null>(null)

  const [notice, setNotice] =
    React.useState<string | null>(null)

  const [page, setPage] =
    React.useState(1)

  const [pendingArchive, setPendingArchive] =
    React.useState<JobApplicationItem | null>(null)

  const [followUpTargetId, setFollowUpTargetId] =
    React.useState<string | null>(null)

  const [recordingFollowUpId, setRecordingFollowUpId] =
    React.useState<string | null>(null)

  const [followUpRecordedIds, setFollowUpRecordedIds] =
    React.useState<string[]>([])

  React.useEffect(() => {
    setApplications(initialApplications)
  }, [initialApplications])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const target = new URLSearchParams(window.location.search).get('followUp')
    if (target) {
      setFollowUpTargetId(target)
      setTab('all')
    }
  }, [])

  const counts = React.useMemo(() => {
    const active = applications.filter(
      (item) => item.outcome === 'active',
    ).length

    const interview = applications.filter(
      (item) =>
        item.stage === 'interview' &&
        item.outcome === 'active',
    ).length

    const offer = applications.filter(
      (item) =>
        (
          item.stage === 'offer' &&
          item.outcome === 'active'
        ) ||
        item.outcome === 'accepted',
    ).length

    const rejected = applications.filter(
      (item) =>
        item.outcome === 'rejected',
    ).length

    const otherClosed = applications.filter(
      (item) =>
        item.outcome === 'ghosted' ||
        item.outcome === 'withdrawn',
    ).length

    const ongoing = applications.filter(
      (item) =>
        item.outcome === 'active' &&
        item.stage !== 'interview' &&
        item.stage !== 'offer',
    ).length

    return {
      total: applications.length,
      active,
      interview,
      offer,
      rejected,
      otherClosed,
      ongoing,
    }
  }, [applications])

  const sources = React.useMemo(
    () =>
      Array.from(
        new Set(
          applications
            .map((item) => item.source)
            .filter(
              (
                value,
              ): value is string =>
                Boolean(value),
            ),
        ),
      ).sort(),
    [applications],
  )

  const visibleApplications =
    React.useMemo(() => {
      const normalizedQuery =
        query.trim().toLowerCase()

      return applications
        .filter((item) => {
          const searchable =
            `${item.companyName} ${item.roleTitle} ${item.source ?? ''} ${item.notes ?? ''}`.toLowerCase()

          if (
            normalizedQuery &&
            !searchable.includes(
              normalizedQuery,
            )
          ) {
            return false
          }

          if (
            stage !== 'all' &&
            item.stage !== stage
          ) {
            return false
          }

          if (
            source !== 'all' &&
            item.source !== source
          ) {
            return false
          }

          if (
            tab === 'active' &&
            item.outcome !== 'active'
          ) {
            return false
          }

          if (
            tab === 'interview' &&
            !(
              item.stage ===
                'interview' &&
              item.outcome ===
                'active'
            )
          ) {
            return false
          }

          if (
            tab === 'offer' &&
            !(
              (
                item.stage === 'offer' &&
                item.outcome === 'active'
              ) ||
              item.outcome ===
                'accepted'
            )
          ) {
            return false
          }

          if (
            tab === 'rejected' &&
            item.outcome !==
              'rejected'
          ) {
            return false
          }

          if (
            tab === 'closed' &&
            item.outcome === 'active'
          ) {
            return false
          }

          return true
        })
        .sort((left, right) => {
          if (sort === 'applied') {
            return (
              new Date(
                right.appliedAt ??
                  right.createdAt,
              ).getTime() -
              new Date(
                left.appliedAt ??
                  left.createdAt,
              ).getTime()
            )
          }

          if (sort === 'company') {
            return left.companyName.localeCompare(
              right.companyName,
              'id',
            )
          }

          return (
            new Date(
              right.updatedAt,
            ).getTime() -
            new Date(
              left.updatedAt,
            ).getTime()
          )
        })
    }, [
      applications,
      query,
      sort,
      source,
      stage,
      tab,
    ])

  const itemsPerPage = 8
  const pageCount = Math.max(
    1,
    Math.ceil(
      visibleApplications.length /
        itemsPerPage,
    ),
  )
  const currentPage = Math.min(
    page,
    pageCount,
  )
  const pageStart =
    (currentPage - 1) * itemsPerPage
  const paginatedApplications =
    visibleApplications.slice(
      pageStart,
      pageStart + itemsPerPage,
    )

  React.useEffect(() => {
    setPage(1)
  }, [query, sort, source, stage, tab])

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(
    application: JobApplicationItem,
  ) {
    setEditing(application)
    setFormOpen(true)
  }

  function saved() {
    setFormOpen(false)
    setEditing(null)

    setNotice(
      'Perubahan lamaran berhasil disimpan.',
    )

    router.refresh()
  }

  async function recordFollowUp(
    application: JobApplicationItem,
  ) {
    if (recordingFollowUpId || busyId) return
    setRecordingFollowUpId(application.id)
    setNotice(null)

    try {
      const response = await fetch(
        `/api/job-applications/${application.id}/follow-up`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      )

      const body = await response
        .json()
        .catch(() => null)

      if (!response.ok) {
        throw new Error(
          body?.error ??
            'Follow-up belum berhasil dicatat.',
        )
      }

      if (body?.application) {
        setApplications((items) =>
          items.map((item) =>
            item.id === application.id ? body.application : item,
          ),
        )
      }

      setFollowUpRecordedIds((ids) =>
        ids.includes(application.id) ? ids : [...ids, application.id],
      )

      setNotice(
        `Follow-up untuk ${application.roleTitle} di ${application.companyName} dicatat. Fokus hari ini & streak kamu diperbarui.`,
      )

      router.refresh()
    } catch (caught) {
      setNotice(
        caught instanceof Error
          ? caught.message
          : 'Follow-up belum berhasil dicatat.',
      )
    } finally {
      setRecordingFollowUpId(null)
    }
  }

  async function archive(
    application: JobApplicationItem,
  ) {
    setBusyId(application.id)
    setNotice(null)

    try {
      const response = await fetch(
        `/api/job-applications/${application.id}`,
        {
          method: 'DELETE',
        },
      )

      const body = await response
        .json()
        .catch(() => null)

      if (!response.ok) {
        throw new Error(
          body?.error ??
            'Lamaran belum berhasil diarsipkan.',
        )
      }

      setApplications((items) =>
        items.filter(
          (item) =>
            item.id !== application.id,
        ),
      )

      setNotice(
        'Lamaran dipindahkan ke arsip.',
      )

      setPendingArchive(null)

      router.refresh()
    } catch (caught) {
      setNotice(
        caught instanceof Error
          ? caught.message
          : 'Lamaran belum berhasil diarsipkan.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const tabs: Array<{
    value: TrackerTab
    label: string
  }> = [
    {
      value: 'all',
      label: 'Semua',
    },
    {
      value: 'active',
      label: 'Aktif',
    },
    {
      value: 'interview',
      label: 'Interview',
    },
    {
      value: 'offer',
      label: 'Offer',
    },
    {
      value: 'rejected',
      label: 'Ditolak',
    },
    {
      value: 'closed',
      label: 'Selesai',
    },
  ]

  const tabCounts: Record<
    TrackerTab,
    number
  > = {
    all: counts.total,
    active: counts.active,
    interview: counts.interview,
    offer: counts.offer,
    rejected: counts.rejected,
    closed:
      counts.total - counts.active,
  }

  const statusDistribution = React.useMemo(() => {
    const closed = Math.max(
      0,
      counts.total - counts.ongoing - counts.interview - counts.offer,
    )

    return [
      { label: 'Masih Aktif', value: counts.ongoing, color: '#2f7df4' },
      { label: 'Interview', value: counts.interview, color: '#7c4dff' },
      { label: 'Diterima', value: counts.offer, color: '#22b573' },
      { label: 'Ditutup', value: closed, color: '#ff5a67' },
    ]
  }, [counts])

  const distributionGradient = React.useMemo(() => {
    if (!counts.total) return 'conic-gradient(var(--hx-e8eef8) 0deg 360deg)'

    let cursor = 0
    const stops = statusDistribution.map((item) => {
      const start = cursor
      cursor += (item.value / counts.total) * 360
      return `${item.color} ${start}deg ${cursor}deg`
    })

    return `conic-gradient(${stops.join(', ')})`
  }, [counts.total, statusDistribution])

  function selectSummaryTab(nextTab: TrackerTab) {
    setTab(nextTab)
    setStage('all')
    setPage(1)
  }

  const monthlyProgress = React.useMemo(() => {
    const formatter = new Intl.DateTimeFormat('id-ID', {
      month: 'short',
      timeZone: 'Asia/Jakarta',
    })
    const now = new Date()

    return Array.from({ length: 3 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (2 - index), 1)
      const value = applications.filter((item) => {
        const appliedDate = new Date(item.appliedAt ?? item.createdAt)
        return appliedDate.getFullYear() === date.getFullYear() && appliedDate.getMonth() === date.getMonth()
      }).length

      return {
        label: formatter.format(date).replace('.', ''),
        value,
      }
    })
  }, [applications])

  const maxMonthlyProgress = Math.max(1, ...monthlyProgress.map((item) => item.value))

  return (
    <div className="mx-auto max-w-[1540px]">
      <DashboardHero
        eyebrowIcon={<CalendarCheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Tracker Lamaran Langkah Karier"
        title="Lamaran Saya"
        description="Pantau semua lamaran kerja yang sudah kamu kirim, perbarui tahapan progres, dan jadwalkan follow-up dalam satu tempat."
        quote="Setiap lamaran yang terpantau membawamu lebih dekat ke offer!"
        illustration={{ src: '/images/illustrations/career-applications-soft.webp', alt: '', width: 960, height: 640 }}
      >
        <div className="mt-4">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <PlusIcon className="h-4 w-4" />
            Tambah Lamaran
          </button>
        </div>
      </DashboardHero>

      <div>
        <div className="min-w-0">

      <section
        id="statistik-lamaran"
        className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 [&>button:last-child]:col-span-2 md:[&>button:last-child]:col-span-1"
      >
        <StatCard
          label="Total Lamaran"
          value={counts.total}
          helper="Semua lamaran tercatat"
          icon={FileTextIcon}
          accent="bg-blue-50 text-blue-600"
          active={tab === 'all'}
          onClick={() => selectSummaryTab('all')}
        />
        <StatCard
          label="Masih Aktif"
          value={counts.active}
          helper="Dalam proses rekrutmen"
          icon={SendIcon}
          accent="bg-violet-50 text-violet-600"
          active={tab === 'active'}
          onClick={() => selectSummaryTab('active')}
        />
        <StatCard
          label="Tahap Interview"
          value={counts.interview}
          helper="Sedang interview"
          icon={CalendarDaysIcon}
          accent="bg-amber-50 text-amber-600"
          active={tab === 'interview'}
          onClick={() => selectSummaryTab('interview')}
        />
        <StatCard
          label="Offer / Diterima"
          value={counts.offer}
          helper="Penawaran berhasil"
          icon={TrophyIcon}
          accent="bg-emerald-50 text-emerald-600"
          active={tab === 'offer'}
          onClick={() => selectSummaryTab('offer')}
        />
        <StatCard
          label="Ditolak"
          value={counts.rejected}
          helper="Proses berakhir"
          icon={CircleXIcon}
          accent="bg-rose-50 text-rose-600"
          active={tab === 'rejected'}
          onClick={() => selectSummaryTab('rejected')}
        />
      </section>

        <aside className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <section className="flex h-full flex-col rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-5 shadow-[0_12px_34px_rgba(31,74,125,.05)]">
            <div className="flex items-start gap-3">
              <span className="icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FolderOpenIcon className="icon-art h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">Kelola Lamaran Kerja</h2>
                <p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">
                  Akses dokumen pendukung dan riwayat analisis CV kamu.
                </p>
              </div>
            </div>

            <div className="mt-auto space-y-2 pt-4">
              <Link
                href="/dashboard/buat-cv"
                className="flex min-h-11 items-center gap-3 rounded-xl border border-[color:var(--hx-dce6f4)] px-3 text-xs font-semibold text-[color:var(--hx-40516f)] transition hover:bg-blue-50"
              >
                <FileTextIcon className="h-4 w-4 text-brand-600" />
                <span className="flex-1">Kelola Dokumen CV</span>
                <ChevronRightIcon className="h-4 w-4 text-[color:var(--hx-8da1bd)]" />
              </Link>
              <Link
                href="/dashboard/riwayat"
                className="flex min-h-11 items-center gap-3 rounded-xl border border-[color:var(--hx-dce6f4)] px-3 text-xs font-semibold text-[color:var(--hx-40516f)] transition hover:bg-blue-50"
              >
                <BarChart3Icon className="h-4 w-4 text-violet-600" />
                <span className="flex-1">Riwayat Analisis CV</span>
                <ChevronRightIcon className="h-4 w-4 text-[color:var(--hx-8da1bd)]" />
              </Link>
            </div>
          </section>

          <section className="flex h-full flex-col rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-5 shadow-[0_12px_34px_rgba(31,74,125,.04)]">
            <h2 className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">Distribusi Status Lamaran</h2>
            <div className="mt-4 flex flex-1 flex-col items-center gap-4">
              <div
                className="relative h-28 w-28 shrink-0 rounded-full"
                style={{ background: distributionGradient }}
                aria-label={`Distribusi ${counts.total} lamaran`}
              >
                <div className="absolute inset-[20px] flex flex-col items-center justify-center rounded-full bg-white shadow-inner">
                  <span className="text-2xl font-black text-[color:var(--hx-091b4a)]">{counts.total}</span>
                  <span className="text-[10px] text-[color:var(--hx-8491a8)]">Total</span>
                </div>
              </div>
              <div className="w-full space-y-1.5">
                {statusDistribution.map((item) => (
                  <div key={item.label} className="flex min-w-0 items-center gap-2 text-[10px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="min-w-0 flex-1 truncate text-[color:var(--hx-607293)]">{item.label}</span>
                    <span className="font-bold text-[color:var(--hx-233657)]">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="flex h-full flex-col rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-5 shadow-[0_12px_34px_rgba(31,74,125,.04)]">
            <h2 className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">Progres Bulanan</h2>
            <p className="mt-1 text-[10px] text-[color:var(--hx-8491a8)]">Jumlah lamaran dalam 3 bulan terakhir.</p>
            <div className="mt-4 flex h-28 flex-1 items-end justify-around gap-4 border-b border-[color:var(--hx-e8eef7)] px-2">
              {monthlyProgress.map((item) => (
                <div key={item.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-bold text-[color:var(--hx-233657)]">{item.value}</span>
                  <div
                    className="w-full max-w-14 rounded-t-lg bg-gradient-to-t from-blue-500 to-blue-300 transition-all"
                    style={{ height: `${Math.max(item.value ? 18 : 4, (item.value / maxMonthlyProgress) * 72)}px` }}
                  />
                  <span className="pb-2 text-[10px] font-semibold capitalize text-[color:var(--hx-607ca7)]">{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="flex h-full flex-col overflow-hidden rounded-2xl border border-amber-100 bg-[linear-gradient(140deg,var(--hx-fffdf7),var(--hx-fff8e9))] p-5 shadow-[0_12px_34px_rgba(31,74,125,.04)]">
            <div className="flex items-center gap-2">
              <span className="icon-tile flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <LightbulbIcon className="icon-art h-4 w-4" />
              </span>
              <h2 className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">Tips Melamar Kerja</h2>
            </div>
            <div className="mt-4 rounded-xl border border-white bg-white/80 p-3.5">
              <p className="text-xs font-bold text-[color:var(--hx-233657)]">Sesuaikan CV untuk setiap posisi</p>
              <p className="mt-1 text-[11px] leading-5 text-[color:var(--hx-607ca7)]">
                Gunakan kata kunci yang relevan dengan deskripsi pekerjaan dan catat hasil follow-up.
              </p>
            </div>
            <div className="mt-auto pt-3">
              <button
                type="button"
                onClick={() => setNotice('Tips: perbarui status setiap ada kabar dan lakukan follow-up setelah 5–7 hari.')}
                className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700"
              >
                Lihat tips praktis
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        </aside>

      <section className="mt-4" aria-label="Daftar lamaran">
        <div className="space-y-3">
          <div className="rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-2.5 shadow-[0_10px_28px_rgba(31,74,125,.03)]">
            <label className="sr-only" htmlFor="tracker-status-mobile">
              Filter status lamaran
            </label>
            <select
              id="tracker-status-mobile"
              value={tab}
              onChange={(event) => selectSummaryTab(event.target.value as TrackerTab)}
              className="min-h-11 w-full rounded-xl border border-[color:var(--hx-d9e5f4)] bg-[color:var(--hx-fbfdff)] px-3 text-xs font-semibold text-[color:var(--hx-40516f)] outline-none sm:hidden"
            >
              {tabs.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label} ({tabCounts[item.value]})
                </option>
              ))}
            </select>

            <div className="hidden items-center gap-1 overflow-x-auto sm:flex">
              {tabs.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => selectSummaryTab(item.value)}
                  aria-pressed={tab === item.value}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition ${
                    tab === item.value
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'border border-transparent text-[color:var(--hx-536785)] hover:bg-blue-50'
                  }`}
                >
                  {item.label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    tab === item.value ? 'bg-white/20 text-white' : 'bg-[color:var(--hx-eef4fd)] text-[color:var(--hx-7b8fa9)]'
                  }`}>
                    {tabCounts[item.value]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2 rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-2.5 shadow-[0_10px_28px_rgba(31,74,125,.03)] sm:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--hx-d9e5f4)] bg-[color:var(--hx-fbfdff)] px-3 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
              <SearchIcon className="h-4 w-4 text-[color:var(--hx-7890b2)]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari perusahaan atau posisi..."
                aria-label="Cari perusahaan atau posisi"
                className="min-w-0 flex-1 bg-transparent text-xs text-[color:var(--hx-233657)] outline-none placeholder:text-[color:var(--hx-9aa8bb)]"
              />
            </label>

            <select
              value={stage}
              onChange={(event) => setStage(event.target.value)}
              aria-label="Filter tahap lamaran"
              className="min-h-11 rounded-xl border border-[color:var(--hx-d9e5f4)] bg-[color:var(--hx-fbfdff)] px-3 text-xs text-[color:var(--hx-40516f)] outline-none"
            >
              <option value="all">Semua Tahap</option>
              {Object.entries(stageLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>

            <select
              value={source}
              onChange={(event) => setSource(event.target.value)}
              aria-label="Filter sumber lamaran"
              className="min-h-11 rounded-xl border border-[color:var(--hx-d9e5f4)] bg-[color:var(--hx-fbfdff)] px-3 text-xs text-[color:var(--hx-40516f)] outline-none"
            >
              <option value="all">Semua Sumber</option>
              {sources.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Urutkan lamaran"
              className="min-h-11 rounded-xl border border-[color:var(--hx-d9e5f4)] bg-[color:var(--hx-fbfdff)] px-3 text-xs text-[color:var(--hx-40516f)] outline-none"
            >
              <option value="updated">Terbaru</option>
              <option value="applied">Tanggal Lamar</option>
              <option value="company">Perusahaan</option>
            </select>
          </div>
        </div>

        {followUpTargetId && (() => {
          const targetApp = applications.find((item) => item.id === followUpTargetId)
          if (!targetApp) return null
          const alreadyDone = followUpRecordedIds.includes(targetApp.id)
          return (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-[color:var(--hx-eff6ff)] px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[color:var(--hx-091b4a)]">
                  Tindak Lanjut Lamaran · {targetApp.roleTitle} di {targetApp.companyName}
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-[color:var(--hx-526987)]">
                  {alreadyDone
                    ? 'Follow-up sudah tercatat untuk lamaran ini.'
                    : 'Sudah menghubungi rekruter atau mengecek status lamaran? Catat sekarang agar riwayat & streak ikut terbarui.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!alreadyDone && (
                  <button
                    type="button"
                    onClick={() => void recordFollowUp(targetApp)}
                    disabled={recordingFollowUpId === targetApp.id}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    {recordingFollowUpId === targetApp.id ? (
                      <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2Icon className="h-3.5 w-3.5" />
                    )}
                    Catat Follow-up
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(targetApp)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3 text-xs font-semibold text-[color:var(--hx-091b4a)] transition hover:bg-blue-50"
                >
                  <PencilIcon className="h-3.5 w-3.5" />
                  Ubah Tahap
                </button>
                <button
                  type="button"
                  onClick={() => setFollowUpTargetId(null)}
                  aria-label="Tutup pengingat follow-up"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[color:var(--hx-526987)] hover:bg-white"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )
        })()}

        {notice && (
          <p role="status" className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-xs text-brand-700">
            {notice}
          </p>
        )}

        <div
          id="tracker-table"
          className="mt-3 overflow-hidden rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white shadow-[0_10px_28px_rgba(31,74,125,.03)]"
        >
          {visibleApplications.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <span className="icon-tile mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-brand-600">
                <BriefcaseBusinessIcon className="icon-art h-7 w-7" />
              </span>
              <h3 className="mt-4 text-base font-extrabold text-[color:var(--hx-091b4a)]">
                {applications.length
                  ? 'Tidak ada lamaran yang cocok'
                  : 'Mulai tracker lamaran pertamamu'}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-[color:var(--hx-607ca7)]">
                {applications.length
                  ? 'Ubah kata kunci atau filter untuk melihat data lainnya.'
                  : 'Catat perusahaan, posisi, dan perkembangan proses agar tidak ada peluang yang terlewat.'}
              </p>
              {!applications.length && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <PlusIcon className="h-4 w-4" />
                  Tambah Lamaran
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="border-b border-[color:var(--hx-e5ebf4)] bg-[color:var(--hx-f8faff)] text-[10px] font-bold uppercase tracking-wider text-[color:var(--hx-607ca7)]">
                    <tr>
                      <th className="px-5 py-3.5">Perusahaan</th>
                      <th className="px-3 py-3.5">Posisi</th>
                      <th className="px-3 py-3.5">Status</th>
                      <th className="px-3 py-3.5">Tanggal Lamar</th>
                      <th className="px-3 py-3.5">Sumber</th>
                      <th className="px-3 py-3.5">Catatan</th>
                      <th className="px-5 py-3.5 text-center">Aksi</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[color:var(--hx-edf1f7)]">
                    {paginatedApplications.map((application, index) => {
                      const statusMeta = applicationStatus(application)
                      return (
                        <tr
                          key={application.id}
                          className="transition hover:bg-[color:var(--hx-f9fbff)]"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold ${
                                index % 4 === 0
                                  ? 'bg-blue-50 text-blue-700'
                                  : index % 4 === 1
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : index % 4 === 2
                                      ? 'bg-violet-50 text-violet-700'
                                      : 'bg-amber-50 text-amber-700'
                              }`}>
                                {initials(application.companyName)}
                              </span>
                              <div className="min-w-0">
                                <p className="max-w-[160px] truncate font-bold text-[color:var(--hx-233657)]">
                                  {application.companyName}
                                </p>
                                {application.jobUrl && (
                                  <a
                                    href={application.jobUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-brand-600 hover:underline"
                                  >
                                    Buka lowongan
                                    <ExternalLinkIcon className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3.5">
                            <p className="max-w-[180px] truncate font-semibold text-[color:var(--hx-233657)]">
                              {application.roleTitle}
                            </p>
                          </td>

                          <td className="px-3 py-3.5">
                            <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-semibold ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-3 py-3.5 text-[color:var(--hx-607293)]">
                            {formatDate(application.appliedAt ?? application.createdAt)}
                          </td>

                          <td className="px-3 py-3.5">
                            <span className="inline-flex max-w-[125px] items-center gap-2 truncate text-[color:var(--hx-607293)]">
                              <SourceLogo source={application.source} />
                              <span className="truncate">{application.source ?? 'Belum diisi'}</span>
                            </span>
                          </td>

                          <td className="px-3 py-3.5">
                            <p className="max-w-[220px] truncate text-[color:var(--hx-607293)]">
                              {application.notes ?? 'Belum ada catatan'}
                            </p>
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            <details className="relative inline-block text-left">
                              <summary className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-lg border border-[color:var(--hx-dce6f4)] text-brand-700 hover:bg-blue-50">
                                <MoreHorizontalIcon className="h-4 w-4" />
                              </summary>
                              <div className="absolute right-0 z-30 mt-1 w-48 rounded-xl border border-[color:var(--hx-dce6f4)] bg-white p-1.5 text-left shadow-xl">
                                <button
                                  type="button"
                                  onClick={() => openEdit(application)}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[color:var(--hx-40516f)] hover:bg-blue-50"
                                >
                                  <PencilIcon className="h-3.5 w-3.5" />
                                  Edit lamaran
                                </button>
                                {application.outcome === 'active' && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.currentTarget.closest('details')?.removeAttribute('open')
                                      void recordFollowUp(application)
                                    }}
                                    disabled={recordingFollowUpId === application.id || busyId === application.id}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-brand-700 hover:bg-blue-50 disabled:opacity-50"
                                  >
                                    {recordingFollowUpId === application.id ? (
                                      <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <MessageSquarePlusIcon className="h-3.5 w-3.5" />
                                    )}
                                    Catat follow-up
                                  </button>
                                )}
                                {application.jobUrl && (
                                  <a
                                    href={application.jobUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[color:var(--hx-40516f)] hover:bg-blue-50"
                                  >
                                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                                    Buka lowongan
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPendingArchive(application)}
                                  disabled={busyId === application.id}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  {busyId === application.id ? (
                                    <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2Icon className="h-3.5 w-3.5" />
                                  )}
                                  Arsipkan
                                </button>
                              </div>
                            </details>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[color:var(--hx-edf1f7)] md:hidden">
                {paginatedApplications.map((application, index) => {
                  const statusMeta = applicationStatus(application)
                  return (
                    <article key={application.id} className="p-4">
                      <div className="flex items-start gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                          index % 2
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-blue-50 text-blue-700'
                        }`}>
                          {initials(application.companyName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[color:var(--hx-233657)]">{application.companyName}</p>
                              <p className="mt-0.5 text-xs text-[color:var(--hx-607293)]">{application.roleTitle}</p>
                            </div>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-semibold ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[color:var(--hx-8491a8)]">
                            <span>{formatDate(application.appliedAt ?? application.createdAt)}</span>
                            {application.source && (
                              <span className="inline-flex items-center gap-1.5">
                                <SourceLogo source={application.source} />
                                {application.source}
                              </span>
                            )}
                          </div>
                          {application.notes && (
                            <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-[color:var(--hx-607293)]">
                              {application.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(application)}
                          className="flex min-h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-[color:var(--hx-dce6f4)] px-3 text-xs font-semibold text-brand-700"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {application.outcome === 'active' && (
                          <button
                            type="button"
                            onClick={() => void recordFollowUp(application)}
                            disabled={recordingFollowUpId === application.id || busyId === application.id}
                            className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-brand-200 bg-[color:var(--hx-eff6ff)] px-3 text-xs font-semibold text-brand-700 disabled:opacity-50"
                          >
                            {recordingFollowUpId === application.id ? (
                              <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <MessageSquarePlusIcon className="h-3.5 w-3.5" />
                            )}
                            Follow-up
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingArchive(application)}
                          disabled={busyId === application.id}
                          aria-label={`Arsipkan lamaran ${application.companyName}`}
                          className="flex min-h-9 items-center justify-center rounded-lg border border-red-100 px-3 text-red-600 disabled:opacity-50"
                        >
                          {busyId === application.id ? (
                            <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2Icon className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </>
          )}

          {visibleApplications.length > 0 && (
            <footer className="flex flex-col gap-3 border-t border-[color:var(--hx-e7edf6)] px-4 py-3 text-[10px] text-[color:var(--hx-607ca7)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <span>
                Menampilkan {pageStart + 1}–{Math.min(pageStart + itemsPerPage, visibleApplications.length)} dari {visibleApplications.length} lamaran
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={currentPage === 1}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-dce6f4)] text-[color:var(--hx-607293)] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </button>

                {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => setPage(pageNumber)}
                    className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold ${
                      currentPage === pageNumber
                        ? 'bg-brand-600 text-white'
                        : 'border border-[color:var(--hx-dce6f4)] bg-white text-[color:var(--hx-607293)] hover:bg-blue-50'
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                  disabled={currentPage === pageCount}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-dce6f4)] text-[color:var(--hx-607293)] disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            </footer>
          )}
        </div>
      </section>

        </div>

      </div>

      {formOpen && (
        <ApplicationFormModal
          key={editing?.id ?? 'new'}
          application={editing}
          resumeDocuments={resumeDocuments}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          onSaved={saved}
        />
      )}

      <ConfirmationDialog
        open={Boolean(pendingArchive)}
        variant="archive"
        title="Arsipkan lamaran?"
        description={pendingArchive
          ? `Lamaran ${pendingArchive.roleTitle} di ${pendingArchive.companyName} akan dipindahkan dari daftar aktif.`
          : ''}
        confirmLabel="Ya, arsipkan"
        cancelLabel="Batal"
        busy={Boolean(pendingArchive && busyId === pendingArchive.id)}
        details={pendingArchive ? (
          <div className="space-y-1">
            <p className="font-semibold text-[color:var(--hx-233657)]">{pendingArchive.companyName}</p>
            <p className="text-xs text-[color:var(--hx-607ca7)]">{pendingArchive.roleTitle}</p>
          </div>
        ) : null}
        onConfirm={() => pendingArchive ? archive(pendingArchive) : undefined}
        onCancel={() => {
          if (!busyId) setPendingArchive(null)
        }}
      />
    </div>
  )
}
