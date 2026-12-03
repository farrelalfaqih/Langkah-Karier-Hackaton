'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  ArrowDownUpIcon,
  CameraIcon,
  CheckIcon,
  CircleCheckBigIcon,
  EyeIcon,
  HistoryIcon,
  LoaderCircleIcon,
  XIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { Clock3Icon } from '@/components/ui/theme-icons'
import { CalendarDaysIcon, GiftIcon, SearchIcon, ShieldCheckIcon } from '@/components/ui/illustrated-icons'
import * as React from 'react'

import { cn } from '@/lib/utils'

export type VerificationClaim = {
  id: string
  userName: string | null
  userEmail: string
  campaignCode: string
  rewardQuantity: number
  status: 'pending_review' | 'approved' | 'rejected'
  proofUrl: string
  createdAt: string
  reviewedAt: string | null
  reviewerName: string | null
  reviewerEmail: string | null
  rejectionReason: string | null
}

type Props = {
  pendingClaims: VerificationClaim[]
  historyClaims: VerificationClaim[]
  stats: { pending: number; processedToday: number; approvedCreditsToday: number }
}

const campaignCopy: Record<string, { title: string; subtitle: string }> = {
  SHARE_SOCIAL: {
    title: 'Posting Story Langkah Karier',
    subtitle: 'Bagikan konten Langkah Karier di Instagram Story',
  },
}

const dateTime = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function campaignLabel(code: string) {
  return campaignCopy[code] ?? {
    title: code.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
    subtitle: 'Program bonus kampanye Langkah Karier',
  }
}

function initials(name: string | null, email: string) {
  const source = name?.trim() || email.split('@')[0]
  return source.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('')
}

function matches(claim: VerificationClaim, query: string) {
  if (!query.trim()) return true
  const needle = query.trim().toLowerCase()
  const campaign = campaignLabel(claim.campaignCode)
  return [claim.userName, claim.userEmail, campaign.title, campaign.subtitle]
    .filter(Boolean)
    .some((value) => value!.toLowerCase().includes(needle))
}

export function VerificationCenter({ pendingClaims, historyClaims, stats }: Props) {
  const router = useRouter()
  const [pendingQuery, setPendingQuery] = React.useState('')
  const [historyQuery, setHistoryQuery] = React.useState('')
  const [historyFilter, setHistoryFilter] = React.useState<'all' | 'approved' | 'rejected'>('all')
  const [sort, setSort] = React.useState<'newest' | 'oldest'>('newest')
  const [busy, setBusy] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [rejecting, setRejecting] = React.useState<VerificationClaim | null>(null)
  const [rejectionReason, setRejectionReason] = React.useState('')

  const visiblePending = React.useMemo(
    () => pendingClaims.filter((claim) => matches(claim, pendingQuery)).sort((a, b) => {
      const difference = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      return sort === 'newest' ? difference : -difference
    }),
    [pendingClaims, pendingQuery, sort],
  )
  const visibleHistory = React.useMemo(
    () => historyClaims.filter((claim) => matches(claim, historyQuery) && (historyFilter === 'all' || claim.status === historyFilter)),
    [historyClaims, historyQuery, historyFilter],
  )

  async function processClaim(claim: VerificationClaim, action: 'approve' | 'reject', reason?: string) {
    setBusy(`${claim.id}:${action}`)
    setError(null)
    try {
      const response = await fetch(`/api/admin/campaign-claims/${claim.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error ?? 'Verifikasi belum berhasil diproses.')
      setRejecting(null)
      setRejectionReason('')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verifikasi belum berhasil diproses.')
    } finally {
      setBusy(null)
    }
  }

  function openReject(claim: VerificationClaim) {
    setError(null)
    setRejectionReason('')
    setRejecting(claim)
  }

  return (
    <div className="space-y-4 pb-8">
      <section className="career-banner relative overflow-hidden border px-6 py-7 sm:px-8 lg:pr-80">
        <div className="relative z-10 max-w-[720px]">
          <p className="text-sm font-semibold text-brand-600">Menu Admin</p>
          <div className="mt-1 flex items-center gap-3">
            <span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--hx-e9f2ff)] text-brand-600"><ShieldCheckIcon className="icon-art h-6 w-6" /></span>
            <h1 className="text-3xl font-extrabold tracking-[-0.025em] text-[color:var(--hx-102454)] sm:text-4xl">Pusat Verifikasi</h1>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[color:var(--hx-667999)]">Tinjau bukti share pengguna, setujui pengajuan yang valid, atau berikan alasan saat bukti perlu ditolak.</p>
        </div>
        <div className="pointer-events-none absolute -right-8 -top-10 hidden h-56 w-80 rounded-full bg-[color:var(--hx-dcebff)]/70 blur-sm md:block" />
        <Image src="/images/illustrations/career-admin-soft.webp" alt="" width={960} height={640} unoptimized className="pointer-events-none absolute inset-y-0 right-5 hidden h-full w-64 object-contain lg:block" />
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <StatCard icon={Clock3Icon} tone="amber" label="Menunggu Verifikasi" value={String(stats.pending)} suffix="bukti share" />
        <StatCard icon={CircleCheckBigIcon} tone="emerald" label="Diverifikasi Hari Ini" value={String(stats.processedToday)} suffix="pengajuan" />
        <StatCard icon={GiftIcon} tone="violet" label="Kredit Dibagikan" value={String(stats.approvedCreditsToday)} suffix="kredit hari ini" />
      </section>

      <section className="overflow-hidden rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white shadow-[0_10px_30px_rgba(47,83,137,0.05)]">
        <div className="flex flex-col gap-4 border-b border-[color:var(--hx-e8eef7)] px-5 py-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[color:var(--hx-7c3aed)] to-[color:var(--hx-ec4899)] text-white"><CameraIcon className="h-5 w-5" /></span>
            <div><div className="flex items-center gap-2"><h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Verifikasi Share Instagram</h2><span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">{stats.pending}</span></div><p className="mt-1 text-sm text-[color:var(--hx-607ca7)]">Daftar bukti kampanye yang menunggu keputusan admin.</p></div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchBox value={pendingQuery} onChange={setPendingQuery} placeholder="Cari nama, email, atau kampanye..." />
            <label className="relative"><ArrowDownUpIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--hx-526987)]" /><select value={sort} onChange={(event) => setSort(event.target.value as 'newest' | 'oldest')} className="h-11 min-w-[158px] appearance-none rounded-xl border border-[color:var(--hx-dce6f3)] bg-white pl-9 pr-4 text-sm font-semibold text-[color:var(--hx-40516f)] outline-none focus:border-brand-500"><option value="newest">Terbaru dulu</option><option value="oldest">Terlama dulu</option></select></label>
          </div>
        </div>

        {error && !rejecting && <div className="mx-5 mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</div>}

        {visiblePending.length === 0 ? (
          <EmptyState title={pendingClaims.length === 0 ? 'Semua bukti sudah diproses' : 'Pengajuan tidak ditemukan'} detail={pendingClaims.length === 0 ? 'Belum ada bukti kampanye yang menunggu verifikasi.' : 'Coba gunakan kata pencarian lain.'} />
        ) : (
          <div className="overflow-x-auto px-4 pb-4 pt-3">
            <table className="w-full min-w-[1050px] border-separate border-spacing-0 text-left">
              <thead><tr className="text-xs font-semibold text-[color:var(--hx-4d607e)]"><th className="rounded-l-xl bg-[color:var(--hx-f1f6fc)] px-4 py-3">Pengguna</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Konten Kampanye</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Bonus</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Waktu Upload</th><th className="rounded-r-xl bg-[color:var(--hx-f1f6fc)] px-4 py-3">Aksi</th></tr></thead>
              <tbody>
                {visiblePending.map((claim) => {
                  const campaign = campaignLabel(claim.campaignCode)
                  const isBusy = busy?.startsWith(claim.id)
                  return (
                    <tr key={claim.id} className="align-middle">
                      <td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><UserCell claim={claim} /></td>
                      <td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><div className="flex items-center gap-3"><Image src="/images/illustrations/instagram-share-poster.png" alt="" width={56} height={40} className="h-10 w-14 rounded-lg border border-[color:var(--hx-e3ebf6)] object-cover" /><div><p className="text-sm font-bold text-[color:var(--hx-263858)]">{campaign.title}</p><p className="mt-0.5 text-xs text-[color:var(--hx-607ca7)]">{campaign.subtitle}</p></div></div></td>
                      <td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5 text-sm font-bold text-violet-700">+{claim.rewardQuantity} Kredit</td>
                      <td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><p className="text-sm text-[color:var(--hx-40516f)]">{dateTime.format(new Date(claim.createdAt))}</p><p className="mt-0.5 text-xs text-[color:var(--hx-8a98ad)]">WIB</p></td>
                      <td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><div className="flex items-center gap-2"><a href={claim.proofUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-[color:var(--hx-d8e4f2)] px-3.5 text-xs font-bold text-brand-700 hover:bg-blue-50"><EyeIcon className="h-4 w-4" />Lihat bukti</a><button type="button" disabled={isBusy} onClick={() => processClaim(claim, 'approve')} className="inline-flex h-10 min-w-[96px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{busy === `${claim.id}:approve` ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <CheckIcon className="h-4 w-4" />}Setujui</button><button type="button" disabled={isBusy} onClick={() => openReject(claim)} className="inline-flex h-10 min-w-[86px] items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 text-xs font-bold text-red-600 hover:bg-red-100 disabled:opacity-60"><XIcon className="h-4 w-4" />Tolak</button></div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <HistorySection claims={visibleHistory} query={historyQuery} onQueryChange={setHistoryQuery} filter={historyFilter} onFilterChange={setHistoryFilter} />

      {rejecting && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup dialog" className="absolute inset-0 bg-[color:var(--hx-scrim-0b1835)]/55 backdrop-blur-[2px]" onClick={() => !busy && setRejecting(null)} />
          <section role="dialog" aria-modal="true" aria-labelledby="reject-title" className="relative w-full max-w-md rounded-[20px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-red-500">Tolak pengajuan</p><h3 id="reject-title" className="mt-2 text-xl font-extrabold text-[color:var(--hx-091b4a)]">Berikan alasan yang jelas</h3><p className="mt-2 text-sm leading-6 text-[color:var(--hx-607ca7)]">Alasan membantu pengguna memperbaiki dan mengirim ulang bukti yang benar.</p></div><button type="button" onClick={() => setRejecting(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--hx-f3f6fa)] text-[color:var(--hx-61728d)] hover:bg-[color:var(--hx-e9eef5)]"><XIcon className="h-4 w-4" /></button></div>
            <textarea autoFocus value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={1000} placeholder="Contoh: Username atau unggahan Story belum terlihat jelas." className="mt-5 min-h-28 w-full resize-y rounded-xl border border-[color:var(--hx-dbe5f1)] p-3 text-sm text-[color:var(--hx-263858)] outline-none placeholder:text-[color:var(--hx-9aa7ba)] focus:border-red-400 focus:ring-4 focus:ring-red-50" />
            <div className="mt-1 flex items-center justify-between text-xs"><span className={rejectionReason.trim().length > 0 && rejectionReason.trim().length < 3 ? 'text-red-500' : 'text-[color:var(--hx-8a98ad)]'}>Minimal 3 karakter</span><span className="text-[color:var(--hx-9aa7ba)]">{rejectionReason.length}/1000</span></div>
            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={Boolean(busy)} onClick={() => setRejecting(null)} className="h-11 rounded-xl border border-[color:var(--hx-dce6f3)] px-5 text-sm font-bold text-[color:var(--hx-536785)]">Batal</button><button type="button" disabled={Boolean(busy) || rejectionReason.trim().length < 3} onClick={() => processClaim(rejecting, 'reject', rejectionReason.trim())} className="inline-flex h-11 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <XIcon className="h-4 w-4" />}Tolak pengajuan</button></div>
          </section>
        </div>
      )}
    </div>
  )
}

function HistorySection({ claims, query, onQueryChange, filter, onFilterChange }: { claims: VerificationClaim[]; query: string; onQueryChange: (value: string) => void; filter: 'all' | 'approved' | 'rejected'; onFilterChange: (value: 'all' | 'approved' | 'rejected') => void }) {
  return <section className="overflow-hidden rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white shadow-[0_10px_30px_rgba(47,83,137,0.05)]"><div className="flex flex-col gap-4 border-b border-[color:var(--hx-e8eef7)] px-5 py-5 xl:flex-row xl:items-center xl:justify-between"><div className="flex items-start gap-3"><span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><HistoryIcon className="icon-art h-5 w-5" /></span><div><h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Riwayat Verifikasi</h2><p className="mt-1 text-sm text-[color:var(--hx-607ca7)]">Semua bukti kampanye yang sudah diproses.</p></div></div><div className="flex flex-col gap-2 lg:flex-row lg:items-center"><SearchBox value={query} onChange={onQueryChange} placeholder="Cari riwayat..." compact /><div className="flex gap-2" role="group" aria-label="Filter status riwayat">{([['all', 'Semua'], ['approved', 'Disetujui'], ['rejected', 'Ditolak']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => onFilterChange(value)} className={cn('h-10 rounded-xl border px-4 text-xs font-bold transition-colors', filter === value ? 'border-brand-600 bg-brand-600 text-white' : 'border-[color:var(--hx-dce6f3)] bg-white text-[color:var(--hx-536785)] hover:bg-[color:var(--hx-f4f8fd)]')}>{label}</button>)}</div></div></div>{claims.length === 0 ? <EmptyState title="Belum ada riwayat yang sesuai" detail="Riwayat verifikasi akan muncul setelah pengajuan diproses." /> : <div className="overflow-x-auto px-4 pb-4 pt-3"><table className="w-full min-w-[960px] border-separate border-spacing-0 text-left"><thead><tr className="text-xs font-semibold text-[color:var(--hx-4d607e)]"><th className="rounded-l-xl bg-[color:var(--hx-f1f6fc)] px-4 py-3">Pengguna</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Konten Kampanye</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Bonus</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Status</th><th className="bg-[color:var(--hx-f1f6fc)] px-4 py-3">Waktu Verifikasi</th><th className="rounded-r-xl bg-[color:var(--hx-f1f6fc)] px-4 py-3">Admin</th></tr></thead><tbody>{claims.map((claim) => { const campaign = campaignLabel(claim.campaignCode); return <tr key={claim.id}><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><UserCell claim={claim} /></td><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><p className="text-sm font-bold text-[color:var(--hx-263858)]">{campaign.title}</p><p className="mt-0.5 text-xs text-[color:var(--hx-607ca7)]">{claim.campaignCode}</p></td><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5 text-sm font-bold text-[color:var(--hx-40516f)]">{claim.rewardQuantity} Kredit</td><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><StatusBadge status={claim.status} />{claim.status === 'rejected' && claim.rejectionReason ? <p className="mt-1 max-w-[180px] text-[11px] text-red-500" title={claim.rejectionReason}>{claim.rejectionReason}</p> : null}</td><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5 text-sm text-[color:var(--hx-40516f)]">{claim.reviewedAt ? dateTime.format(new Date(claim.reviewedAt)) : '—'}</td><td className="border-b border-[color:var(--hx-edf1f7)] px-4 py-3.5"><p className="text-sm font-semibold text-[color:var(--hx-40516f)]">{claim.reviewerName || claim.reviewerEmail?.split('@')[0] || 'Admin'}</p></td></tr> })}</tbody></table></div>}</section>
}

function StatCard({ icon: Icon, tone, label, value, suffix }: { icon: React.ComponentType<{ className?: string }>; tone: 'amber' | 'emerald' | 'violet'; label: string; value: string; suffix: string }) {
  const styles = { amber: 'bg-amber-50 text-amber-500', emerald: 'bg-emerald-50 text-emerald-600', violet: 'bg-violet-50 text-violet-600' }
  return <article className="flex min-h-[104px] items-center gap-4 rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white px-5 py-4 shadow-[0_8px_24px_rgba(47,83,137,0.04)]"><span className={cn('icon-tile text-brand-600 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl', styles[tone])}><Icon className="icon-art h-7 w-7" /></span><div><p className="text-sm font-semibold text-[color:var(--hx-40516f)]">{label}</p><div className="mt-1 flex items-end gap-2"><strong className="text-3xl font-extrabold leading-none text-[color:var(--hx-102454)]">{value}</strong><span className="pb-0.5 text-xs text-[color:var(--hx-7b8aa3)]">{suffix}</span></div></div></article>
}

function SearchBox({ value, onChange, placeholder, compact = false }: { value: string; onChange: (value: string) => void; placeholder: string; compact?: boolean }) {
  return <label className={cn('relative block', compact ? 'sm:w-[220px]' : 'sm:w-[320px]')}><SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--hx-7587a2)]" /><input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-11 w-full rounded-xl border border-[color:var(--hx-dce6f3)] bg-white pl-10 pr-3 text-sm text-[color:var(--hx-40516f)] outline-none placeholder:text-[color:var(--hx-93a0b3)] focus:border-brand-500 focus:ring-4 focus:ring-blue-50" /></label>
}

function UserCell({ claim }: { claim: VerificationClaim }) {
  return <div className="flex min-w-[190px] items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[color:var(--hx-e8f1ff)] to-[color:var(--hx-d5e5ff)] text-xs font-extrabold text-brand-700 ring-1 ring-[color:var(--hx-cfdef3)]">{initials(claim.userName, claim.userEmail)}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-[color:var(--hx-263858)]">{claim.userName || claim.userEmail.split('@')[0]}</p><p className="truncate text-xs text-[color:var(--hx-607ca7)]">{claim.userEmail}</p></div></div>
}

function StatusBadge({ status }: { status: VerificationClaim['status'] }) {
  if (status === 'approved') return <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700"><CircleCheckBigIcon className="h-3.5 w-3.5" />Disetujui</span>
  if (status === 'rejected') return <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600"><XIcon className="h-3.5 w-3.5" />Ditolak</span>
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700"><Clock3Icon className="h-3.5 w-3.5" />Menunggu</span>
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="px-5 py-14 text-center"><span className="icon-tile mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[color:var(--hx-eef5ff)] text-brand-600"><CalendarDaysIcon className="icon-art h-6 w-6" /></span><h3 className="mt-3 text-sm font-bold text-[color:var(--hx-263858)]">{title}</h3><p className="mt-1 text-sm text-[color:var(--hx-8090a8)]">{detail}</p></div>
}
