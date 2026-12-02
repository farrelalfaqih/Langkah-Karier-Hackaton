import Link from 'next/link'
import { ArrowRightIcon, Building2, MapPin, MonitorSmartphone } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BriefcaseBusinessIcon, Clock3 } from '@/components/ui/theme-icons'
import type { ReactNode } from 'react'

import { SaveJobButton } from '@/features/jobs/components/SaveJobButton'

export interface JobPreview {
  id: string
  title: string
  company: string
  city: string | null
  workMode: string
  employmentType: string
  lastVerifiedAt?: Date | string | null
}

export const jobLabels: Record<string, string> = {
  full_time: 'Full-time', part_time: 'Part-time', contract: 'Kontrak', internship: 'Magang', temporary: 'Sementara',
  onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote',
}

const avatarStyles = [
  'bg-emerald-100 text-emerald-700', 'bg-blue-100 text-blue-700', 'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-700', 'bg-cyan-100 text-cyan-700', 'bg-rose-100 text-rose-700',
]

function companyStyle(company: string) {
  const value = Array.from(company).reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return avatarStyles[value % avatarStyles.length]
}

function freshness(value?: Date | string | null) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  const elapsed = Math.max(0, Date.now() - date.getTime())
  const hours = Math.floor(elapsed / 3_600_000)
  if (hours < 1) return { label: 'Baru saja', isNew: true }
  if (hours < 24) return { label: `${hours} jam lalu`, isNew: true }
  const days = Math.floor(hours / 24)
  return { label: `${days} hari lalu`, isNew: days <= 2 }
}

function JobMeta({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-f3f7fd)] px-2.5 py-1.5 text-[11px] font-semibold text-[color:var(--hx-607596)]"><Icon className="h-3.5 w-3.5" />{children}</span>
}

export function JobPreviewList({
  items,
  status,
  detailBasePath = '/dashboard/lowongan',
  showSaveAction = false,
  authenticated = false,
  savedJobIds = new Set<string>(),
  refreshAfterSaveChange = false,
}: {
  items: JobPreview[]
  status: 'ready' | 'disabled' | 'unavailable'
  detailBasePath?: string
  showSaveAction?: boolean
  authenticated?: boolean
  savedJobIds?: ReadonlySet<string>
  refreshAfterSaveChange?: boolean
}) {
  if (!items.length) return (
    <div className="flex min-h-52 flex-col items-center justify-center px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-brand-600"><BriefcaseBusinessIcon className="h-7 w-7" /></span>
      <p className="mt-4 text-base font-bold text-[color:var(--hx-091b4a)]">{status === 'disabled' ? 'Lowongan segera tersedia' : status === 'unavailable' ? 'Lowongan belum dapat dimuat' : 'Belum ada lowongan yang cocok'}</p>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[color:var(--hx-647b9f)]">{status === 'disabled' ? 'Katalog akan tampil setelah sinkronisasi crawler diaktifkan.' : status === 'unavailable' ? 'Coba muat kembali halaman ini dalam beberapa saat.' : 'Coba ubah kata kunci, kategori, atau filter pencarian.'}</p>
    </div>
  )

  return <div className="divide-y divide-[color:var(--hx-edf2fa)]">
    {items.map((job) => {
      const updated = freshness(job.lastVerifiedAt)
      const detailHref = `${detailBasePath}/${job.id}`
      const loginHref = `/login?next=${encodeURIComponent(detailHref)}`

      return <div key={job.id} className="group grid gap-3 px-5 py-4 transition hover:bg-[color:var(--hx-f9fbff)] sm:grid-cols-[52px_minmax(0,1fr)_auto] sm:items-center sm:px-6">
        <Link href={detailHref} aria-label={`Lihat lowongan ${job.title} di ${job.company}`} className={`flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold ${companyStyle(job.company)}`}>
          <span aria-hidden="true">{job.company.charAt(0).toUpperCase()}</span>
        </Link>
        <Link href={detailHref} className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--hx-1764ee)]">
          <span className="block truncate text-sm font-extrabold text-[color:var(--hx-091b4a)] sm:text-base">{job.title}</span>
          <span className="mt-1 flex items-center gap-1.5 truncate text-xs font-medium text-[color:var(--hx-607596)]"><Building2 className="h-3.5 w-3.5 shrink-0" />{job.company}</span>
          <span className="mt-2 flex flex-wrap gap-2">
            {job.employmentType && <JobMeta icon={BriefcaseBusinessIcon}>{jobLabels[job.employmentType] ?? job.employmentType}</JobMeta>}
            {job.city && <JobMeta icon={MapPin}>{job.city}</JobMeta>}
            {job.workMode && <JobMeta icon={MonitorSmartphone}>{jobLabels[job.workMode] ?? job.workMode}</JobMeta>}
          </span>
        </Link>
        <span className="flex items-center justify-between gap-3 pl-16 sm:justify-end sm:pl-0">
          {updated && <span className="text-right"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold ${updated.isNew ? 'bg-emerald-50 text-emerald-700' : 'bg-[color:var(--hx-f3f6fb)] text-[color:var(--hx-7587a1)]'}`}>{updated.isNew ? 'Baru' : 'Aktif'}</span><span className="mt-1.5 flex items-center gap-1 text-[10px] text-[color:var(--hx-8a9ab0)]"><Clock3 className="h-3 w-3" />{updated.label}</span></span>}
          {showSaveAction && <SaveJobButton jobId={job.id} authenticated={authenticated} initialSaved={savedJobIds.has(job.id)} loginHref={loginHref} refreshAfterChange={refreshAfterSaveChange} />}
          <Link href={detailHref} aria-label={`Buka detail ${job.title}`} className="grid h-9 w-9 place-items-center rounded-full border border-[color:var(--hx-e0e9f6)] text-[color:var(--hx-5776a4)] transition group-hover:translate-x-1 group-hover:border-[color:var(--hx-b8cff2)] group-hover:text-[color:var(--hx-1764ee)]"><ArrowRightIcon className="h-4 w-4" /></Link>
        </span>
      </div>
    })}
  </div>
}
