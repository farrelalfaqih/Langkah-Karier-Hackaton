'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { ArrowRightIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, MoreVerticalIcon, XIcon } from 'lucide-react'
import { AlertTriangleIcon, BarChart3Icon, CoinsIcon, DownloadIcon, FilePenLineIcon, FileTextIcon, FileUpIcon, LightbulbIcon, SearchIcon, StarIcon, Trash2Icon } from '@/components/ui/illustrated-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

export interface HistoryItem {
  id: string
  targetRole: string
  candidateName: string | null
  cvFilename: string | null
  createdAt: string
  status: string
  score: number | null
}

type Filter = 'all' | 'completed' | 'active' | 'failed'
type Sort = 'newest' | 'oldest' | 'highest'
type AnalysisSource = 'upload' | 'builder'
const PAGE_SIZE = 6

type PendingAction =
  | { kind: 'navigate'; href: string; title: string; description: string; confirmLabel: string; item?: HistoryItem }
  | { kind: 'delete'; item: HistoryItem }

function statusMeta(status: string) {
  switch (status) {
    case 'completed':
      return { label: 'Selesai', className: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' }
    case 'processing':
    case 'queued':
      return { label: 'Diproses', className: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' }
    case 'failed':
      return { label: 'Gagal', className: 'bg-red-50 text-red-700', dot: 'bg-red-500' }
    case 'cancelled':
      return { label: 'Dibatalkan', className: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' }
    case 'awaiting_share':
      return { label: 'Menunggu share', className: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' }
    case 'awaiting_payment':
      return { label: 'Menunggu pembayaran', className: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' }
    case 'waiting_verification':
      return { label: 'Menunggu verifikasi', className: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' }
    default:
      return { label: 'Dalam proses', className: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' }
  }
}

function formatDate(value: string) {
  const date = new Date(value)
  return {
    date: date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }),
    time: `${date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`,
  }
}

function scoreClass(score: number | null) {
  if (score === null) return 'bg-slate-100 text-slate-500'
  if (score >= 75) return 'bg-emerald-50 text-emerald-700'
  if (score >= 60) return 'bg-amber-50 text-amber-700'
  return 'bg-red-50 text-red-700'
}

export function HistoryDashboard({
  items,
  creditsPerReport,
}: {
  items: HistoryItem[]
  creditsPerReport: number
}) {
  const router = useRouter()
  const [query, setQuery] = React.useState('')
  const [filter, setFilter] = React.useState<Filter>('all')
  const [sort, setSort] = React.useState<Sort>('newest')
  const [page, setPage] = React.useState(1)
  const [showInsight, setShowInsight] = React.useState(true)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [pendingAction, setPendingAction] = React.useState<PendingAction | null>(null)

  const completed = items.filter((item) => item.status === 'completed')
  const scores = completed.map((item) => item.score).filter((score): score is number => typeof score === 'number')
  const averageScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null
  const needsRevision = completed.filter((item) => item.score !== null && item.score < 75).length
  const activeCount = items.filter((item) => !['completed', 'failed', 'cancelled'].includes(item.status)).length
  const failedCount = items.filter((item) => ['failed', 'cancelled'].includes(item.status)).length

  const filtered = items.filter((item) => {
    const search = query.trim().toLocaleLowerCase('id-ID')
    const matchesText = !search || [item.targetRole, item.cvFilename, item.candidateName]
      .some((value) => value?.toLocaleLowerCase('id-ID').includes(search))
    const matchesStatus = filter === 'all' || (filter === 'completed'
      ? item.status === 'completed'
      : filter === 'failed'
        ? ['failed', 'cancelled'].includes(item.status)
        : !['completed', 'failed', 'cancelled'].includes(item.status))
    return matchesText && matchesStatus
  }).sort((a, b) => {
    if (sort === 'highest') return (b.score ?? -1) - (a.score ?? -1) || Date.parse(b.createdAt) - Date.parse(a.createdAt)
    return sort === 'oldest'
      ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
      : Date.parse(b.createdAt) - Date.parse(a.createdAt)
  })

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const firstVisible = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const lastVisible = Math.min(currentPage * PAGE_SIZE, filtered.length)

  function changeFilter(next: Filter) {
    setFilter(next)
    setPage(1)
  }

  function requestNewAnalysis(source?: AnalysisSource) {
    const sourceLabel = source === 'builder' ? 'CV Builder' : source === 'upload' ? 'file PDF' : 'CV'
    setPendingAction({
      kind: 'navigate',
      href: source ? `/dashboard/analisis-baru?source=${source}` : '/dashboard/analisis-baru',
      title: 'Mulai analisis CV baru?',
      description: `Kamu akan diarahkan untuk memilih ${sourceLabel}. Kredit belum digunakan sampai data lengkap dan konfirmasi terakhir disetujui.`,
      confirmLabel: source === 'builder' ? 'Pilih dari CV Builder' : source === 'upload' ? 'Upload CV PDF' : 'Lanjut pilih CV',
    })
  }

  function requestOpenAnalysis(item: HistoryItem) {
    setPendingAction({
      kind: 'navigate',
      href: `/dashboard/analisis/${item.id}`,
      title: item.status === 'completed' ? 'Buka laporan analisis?' : 'Lihat proses analisis?',
      description: item.status === 'completed'
        ? `Kamu akan membuka laporan untuk ${item.targetRole}. Tidak ada Kredit yang digunakan.`
        : `Kamu akan melihat status terbaru analisis ${item.targetRole}. Tidak ada proses baru yang dibuat.`,
      confirmLabel: item.status === 'completed' ? 'Buka laporan' : 'Lihat proses',
      item,
    })
  }

  async function deleteAnalysis(item: HistoryItem) {
    setDeletingId(item.id)
    setDeleteError(null)
    try {
      const response = await fetch(`/api/analyses/${item.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Riwayat analisis belum berhasil dihapus.')
      router.refresh()
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Riwayat analisis belum berhasil dihapus.')
    } finally {
      setDeletingId(null)
      setPendingAction(null)
    }
  }

  function confirmPendingAction() {
    if (!pendingAction) return
    if (pendingAction.kind === 'delete') {
      void deleteAnalysis(pendingAction.item)
      return
    }
    router.push(pendingAction.href)
    setPendingAction(null)
  }

  return (
    <div className="mx-auto max-w-[1660px]">
      <DashboardHero
        eyebrowIcon={<FileTextIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="Analisis CV Langkah Karier"
        title="Riwayat Analisis CV"
        description="Lihat semua proses analisis CV yang pernah kamu lakukan beserta hasil dan laporannya dalam satu tempat."
        quote="CV yang lebih baik untuk peluang karier yang lebih besar!"
        illustration={{ src: '/images/illustrations/career-analysis-soft.webp', halloweenSrc: '/images/illustrations/halloween/career-history.webp', alt: '', width: 960, height: 640 }}
      />

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <main className="min-w-0 space-y-3">
          {deleteError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{deleteError}</div>}

          {showInsight && (
            <section className="flex min-h-[64px] items-center gap-3 rounded-[18px] border border-[color:var(--hx-d9e8fb)] bg-[color:var(--hx-f0f7ff)] px-4 py-3">
              <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-500"><LightbulbIcon className="icon-art h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><p className="text-xs font-bold text-[color:var(--hx-263756)]">{needsRevision > 0 ? `${needsRevision} CV perlu ditingkatkan agar peluang lolos ATS lebih tinggi` : 'Tingkatkan peluang lolos ATS dengan CV yang relevan'}</p><p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">Pastikan CV sesuai dengan posisi tujuan dan gunakan rekomendasi dari hasil analisis.</p></div>
              <Link href="/blog" className="hidden shrink-0 items-center gap-2 rounded-full border border-[color:var(--hx-d6e5f8)] bg-white px-4 py-2 text-[11px] font-semibold text-brand-700 hover:bg-blue-50 sm:inline-flex">Pelajari Tips CV <ArrowRightIcon className="h-3.5 w-3.5" /></Link>
              <button type="button" onClick={() => setShowInsight(false)} aria-label="Tutup informasi" className="rounded-lg p-1.5 text-brand-700 hover:bg-blue-100"><XIcon className="h-4 w-4" /></button>
            </section>
          )}

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan riwayat analisis">
            {[
              { label: 'Total Analisis', value: items.length, helper: 'Tersimpan di akunmu', icon: FileTextIcon, accent: 'bg-blue-50 text-brand-600' },
              { label: 'Rata-rata Skor', value: averageScore === null ? '—' : `${averageScore}/100`, helper: 'Dari laporan selesai', icon: StarIcon, accent: 'bg-amber-50 text-amber-500' },
              { label: 'Perlu Direvisi', value: needsRevision, helper: 'Skor di bawah 75', icon: AlertTriangleIcon, accent: 'bg-red-50 text-red-500' },
              { label: 'Laporan Siap', value: completed.length, helper: 'Siap dilihat atau dicetak', icon: DownloadIcon, accent: 'bg-indigo-50 text-indigo-600' },
            ].map(({ label, value, helper, icon: Icon, accent }) => (
              <article key={label} className="flex min-h-[104px] items-center gap-3 rounded-[18px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 shadow-[0_7px_20px_rgba(31,74,125,.04)]">
                <span className={`icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${accent}`}><Icon className="icon-art h-5 w-5" /></span>
                <div className="min-w-0"><p className="text-[10px] font-medium text-[color:var(--hx-60718d)]">{label}</p><p className="mt-1 truncate text-xl font-extrabold text-[color:var(--hx-091b4a)]">{value}</p><p className="mt-1 truncate text-[9px] text-[color:var(--hx-607ca7)]">{helper}</p></div>
              </article>
            ))}
          </section>

          <section id="daftar-riwayat" className="overflow-hidden rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white shadow-[0_10px_28px_rgba(31,74,125,.035)]">
            <div className="px-4 pb-3 pt-4 sm:px-5">
              <h2 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Daftar Riwayat Analisis</h2>
              <p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">Berikut semua CV yang pernah kamu analisis.</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[color:var(--hx-e1ecfc)] bg-white px-3 text-[color:var(--hx-607ca7)]">
                  <SearchIcon className="h-4 w-4 shrink-0" />
                  <span className="sr-only">Cari riwayat analisis</span>
                  <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Cari nama file, posisi tujuan, atau kata kunci..." className="min-w-0 flex-1 bg-transparent text-xs text-[color:var(--hx-233657)] outline-none placeholder:text-[color:var(--hx-8c9ab0)]" />
                </label>
                <div role="group" aria-label="Filter status analisis" className="flex flex-wrap gap-1.5">
                  {([
                    ['all', `Semua (${items.length})`],
                    ['completed', `Selesai (${completed.length})`],
                    ['active', `Diproses (${activeCount})`],
                    ['failed', `Gagal (${failedCount})`],
                  ] as const).map(([value, label]) => (
                    <button key={value} type="button" onClick={() => changeFilter(value)} aria-pressed={filter === value} className={`h-9 rounded-xl border px-3 text-[10px] font-semibold transition ${filter === value ? 'border-brand-600 bg-brand-600 text-white' : 'border-[color:var(--hx-e1ecfc)] bg-white text-[color:var(--hx-40547b)] hover:bg-blue-50'}`}>{label}</button>
                  ))}
                </div>
                <label className="ml-auto flex items-center gap-2 text-[10px] text-[color:var(--hx-536785)]">Urutkan:<span className="relative"><select value={sort} onChange={(event) => { setSort(event.target.value as Sort); setPage(1) }} className="h-9 appearance-none rounded-xl border border-[color:var(--hx-e1ecfc)] bg-white pl-3 pr-8 text-[10px] font-medium text-[color:var(--hx-40547b)]"><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="highest">Skor tertinggi</option></select><ChevronDownIcon className="pointer-events-none absolute right-2 top-2.5 h-4 w-4" /></span></label>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="border-t border-[color:var(--hx-e7edf6)] px-5 py-12 text-center"><span className="icon-tile mx-auto flex h-16 w-16 items-center justify-center text-brand-600"><FileTextIcon className="icon-art h-8 w-8" /></span><p className="mt-3 text-sm font-semibold text-[color:var(--hx-263756)]">Belum ada riwayat analisis</p><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Mulai analisis CV agar hasilnya muncul di sini.</p><button type="button" onClick={() => requestNewAnalysis()} className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">Mulai Analisis</button></div>
            ) : filtered.length === 0 ? (
              <div className="border-t border-[color:var(--hx-e7edf6)] px-5 py-12 text-center"><SearchIcon className="mx-auto h-8 w-8 text-[color:var(--hx-9db3d1)]" /><p className="mt-3 text-sm font-semibold text-[color:var(--hx-263756)]">Tidak ada analisis yang cocok</p><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Coba kata kunci atau filter lain.</p></div>
            ) : (
              <>
                <div className="overflow-x-auto px-3 pb-2">
                  <table className="w-full min-w-[780px] border-separate border-spacing-y-1.5 text-left">
                    <thead className="text-[9px] font-bold uppercase tracking-[0.07em] text-[color:var(--hx-607ca7)]"><tr><th className="rounded-l-lg bg-[color:var(--hx-f5f8fc)] px-3 py-2.5">File CV</th><th className="bg-[color:var(--hx-f5f8fc)] px-3 py-2.5">Posisi Tujuan</th><th className="bg-[color:var(--hx-f5f8fc)] px-3 py-2.5 text-center">Skor</th><th className="bg-[color:var(--hx-f5f8fc)] px-3 py-2.5">Status</th><th className="bg-[color:var(--hx-f5f8fc)] px-3 py-2.5">Tanggal Analisis</th><th className="rounded-r-lg bg-[color:var(--hx-f5f8fc)] px-3 py-2.5">Aksi</th></tr></thead>
                    <tbody>
                      {visible.map((item) => {
                        const meta = statusMeta(item.status)
                        const createdAt = formatDate(item.createdAt)
                        return (
                          <tr key={item.id} className="group">
                            <td className="rounded-l-xl border-y border-l border-[color:var(--hx-e5ebf4)] px-3 py-2.5"><div className="flex min-w-0 items-center gap-2.5"><span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-600"><FileTextIcon className="icon-art h-4 w-4" /></span><div className="min-w-0"><p className="max-w-[180px] truncate text-[11px] font-bold text-[color:var(--hx-263756)]">{item.cvFilename || `CV ${item.targetRole}`}</p><p className="mt-0.5 text-[9px] text-[color:var(--hx-8290a9)]">Dokumen CV</p></div></div></td>
                            <td className="border-y border-[color:var(--hx-e5ebf4)] px-3 py-2.5"><p className="max-w-[180px] truncate text-[11px] font-bold text-[color:var(--hx-263756)]">{item.targetRole}</p><p className="mt-0.5 max-w-[180px] truncate text-[9px] text-[color:var(--hx-8290a9)]">{item.candidateName || 'Target karier'}</p></td>
                            <td className="border-y border-[color:var(--hx-e5ebf4)] px-3 py-2.5 text-center"><span className={`inline-flex rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold ${scoreClass(item.status === 'completed' ? item.score : null)}`}>{item.status === 'completed' && item.score !== null ? `${item.score}/100` : '—'}</span></td>
                            <td className="border-y border-[color:var(--hx-e5ebf4)] px-3 py-2.5"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10px] font-semibold ${meta.className}`}><span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />{meta.label}</span></td>
                            <td className="border-y border-[color:var(--hx-e5ebf4)] px-3 py-2.5 text-[10px] text-[color:var(--hx-536785)]"><p>{createdAt.date}</p><p className="mt-0.5 text-[9px] text-[color:var(--hx-8290a9)]">{createdAt.time}</p></td>
                            <td className="rounded-r-xl border-y border-r border-[color:var(--hx-e5ebf4)] px-3 py-2.5"><div className="flex items-center gap-2"><button type="button" onClick={() => requestOpenAnalysis(item)} className="inline-flex h-8 min-w-[100px] items-center justify-center gap-1.5 rounded-lg border border-[color:var(--hx-e1ecfc)] px-3 text-[10px] font-semibold text-brand-700 hover:bg-blue-50">Lihat Detail <ArrowRightIcon className="h-3.5 w-3.5" /></button><details className="relative"><summary className="flex h-8 w-7 cursor-pointer list-none items-center justify-center rounded-lg text-[color:var(--hx-536785)] hover:bg-blue-50 hover:text-brand-700 [&::-webkit-details-marker]:hidden" aria-label="Opsi analisis"><MoreVerticalIcon className="h-4 w-4" /></summary><div className="absolute bottom-8 right-0 z-20 w-40 rounded-lg border border-[color:var(--hx-dce9fb)] bg-white p-1 shadow-lg"><button type="button" onClick={() => requestOpenAnalysis(item)} className="block w-full rounded-md px-2 py-1.5 text-left text-[11px] text-[color:var(--hx-40547b)] hover:bg-blue-50">Lihat detail</button>{['completed', 'failed', 'cancelled'].includes(item.status) && <button type="button" onClick={() => setPendingAction({ kind: 'delete', item })} disabled={deletingId === item.id} className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2Icon className="h-3.5 w-3.5" />{deletingId === item.id ? 'Menghapus...' : 'Hapus riwayat'}</button>}</div></details></div></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--hx-edf1f7)] px-5 py-3"><p className="text-[10px] text-[color:var(--hx-607ca7)]">Menampilkan {firstVisible}–{lastVisible} dari {filtered.length} hasil</p><div className="flex items-center gap-1.5"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Halaman sebelumnya" className="flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-dce9fb)] text-[color:var(--hx-536785)] hover:bg-blue-50 disabled:opacity-40"><ChevronLeftIcon className="h-4 w-4" /></button>{Array.from({ length: pageCount }, (_, index) => index + 1).slice(Math.max(0, currentPage - 3), Math.max(5, currentPage + 2)).map((number) => <button key={number} type="button" onClick={() => setPage(number)} aria-current={number === currentPage ? 'page' : undefined} className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-[10px] font-bold ${number === currentPage ? 'border-brand-600 bg-brand-600 text-white' : 'border-[color:var(--hx-dce9fb)] text-[color:var(--hx-536785)] hover:bg-blue-50'}`}>{number}</button>)}<button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Halaman berikutnya" className="flex h-8 w-8 items-center justify-center rounded-lg border border-[color:var(--hx-dce9fb)] text-[color:var(--hx-536785)] hover:bg-blue-50 disabled:opacity-40"><ChevronRightIcon className="h-4 w-4" /></button></div></div>
              </>
            )}
          </section>
        </main>

        <aside className="space-y-3">
          <section className="rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 shadow-[0_8px_24px_rgba(31,74,125,.04)]">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-brand-600"><FileTextIcon className="icon-art h-4 w-4" /></span>Mulai dari CV Kamu</h2>
            <p className="mt-3 text-[11px] leading-5 text-[color:var(--hx-647893)]">Analisis CV sekarang dan dapatkan evaluasi mendalam serta rekomendasi perbaikan sesuai posisi tujuan.</p>
            <div className="mt-4 space-y-2">
              <button type="button" onClick={() => requestNewAnalysis('builder')} className="group flex min-h-12 w-full items-center gap-3 rounded-xl border border-[color:var(--hx-e1ecfc)] px-3 text-left hover:bg-blue-50"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-brand-600"><FilePenLineIcon className="icon-art h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-[color:var(--hx-263756)]">Pilih dari CV Builder</span><span className="block text-[9px] text-[color:var(--hx-8290a9)]">Gunakan CV yang sudah kamu buat</span></span><ChevronRightIcon className="h-4 w-4 text-brand-600" /></button>
              <button type="button" onClick={() => requestNewAnalysis('upload')} className="group flex min-h-12 w-full items-center gap-3 rounded-xl border border-[color:var(--hx-e1ecfc)] px-3 text-left hover:bg-blue-50"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-brand-600"><FileUpIcon className="icon-art h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-[color:var(--hx-263756)]">Upload CV PDF</span><span className="block text-[9px] text-[color:var(--hx-8290a9)]">Format PDF, maksimal 5 MB</span></span><ChevronRightIcon className="h-4 w-4 text-brand-600" /></button>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[10px] text-amber-800"><CoinsIcon className="h-4 w-4 text-amber-500" /><strong>{creditsPerReport} Kredit</strong> per analisis berhasil</div>
            <button type="button" onClick={() => requestNewAnalysis()} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-xs font-semibold text-white shadow-[0_6px_14px_rgba(37,99,235,.2)] hover:bg-brand-700">Mulai Analisis <ArrowRightIcon className="h-4 w-4" /></button>
          </section>

          <section className="rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 shadow-[0_8px_24px_rgba(31,74,125,.04)]">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600"><BarChart3Icon className="icon-art h-4 w-4" /></span>Status Analisis</h2>
            <div className="mt-3 divide-y divide-[color:var(--hx-edf1f7)]">
              {[
                { label: 'Selesai', value: completed.length, color: 'bg-emerald-500', percent: items.length ? Math.round((completed.length / items.length) * 100) : 0 },
                { label: 'Diproses', value: activeCount, color: 'bg-blue-500', percent: items.length ? Math.round((activeCount / items.length) * 100) : 0 },
                { label: 'Gagal', value: failedCount, color: 'bg-red-500', percent: items.length ? Math.round((failedCount / items.length) * 100) : 0 },
              ].map((status) => <div key={status.label} className="flex items-center gap-3 py-2.5"><span className={`h-2.5 w-2.5 rounded-full ring-4 ring-opacity-10 ${status.color}`} /><span className="flex-1 text-[11px] font-medium text-[color:var(--hx-40516f)]">{status.label}</span><strong className="text-xs text-[color:var(--hx-091b4a)]">{status.value}</strong><span className="w-8 text-right text-[10px] text-[color:var(--hx-8290a9)]">{status.percent}%</span></div>)}
            </div>
          </section>

          <section id="tips-analisis" className="rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 shadow-[0_8px_24px_rgba(31,74,125,.04)]">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-500"><LightbulbIcon className="icon-art h-4 w-4" /></span>Tips Meningkatkan Skor CV</h2>
            <p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-607ca7)]">Panduan lengkap langsung dari Blog Langkah Karier.</p>
            <ul className="mt-3 space-y-1.5">
              {[
                { href: '/blog/cara-membuat-cv-ats-friendly', label: 'Cara membuat CV ATS-friendly' },
                { href: '/blog/cara-menulis-pengalaman-kerja-di-cv', label: 'Menulis pengalaman kerja yang meyakinkan' },
                { href: '/blog/tips-cv-fresh-graduate-tanpa-pengalaman', label: 'Contoh CV fresh graduate tanpa pengalaman' },
                { href: '/blog/cara-mengecek-cv-ats-dan-kesalahan-umum', label: 'Cek CV ATS & kesalahan umum' },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="group flex items-center justify-between gap-2 rounded-lg border border-[color:var(--hx-eaf1fb)] bg-[color:var(--hx-f8fbff)] px-3 py-2 text-[10px] font-semibold leading-4 text-[color:var(--hx-344866)] transition hover:border-brand-300 hover:bg-white">
                    {item.label}
                    <ArrowRightIcon className="h-3 w-3 shrink-0 text-brand-600 transition group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/blog" className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-brand-700 hover:underline">Lihat semua artikel <ArrowRightIcon className="h-3 w-3" /></Link>
          </section>
        </aside>
      </div>

      <ConfirmationDialog
        open={pendingAction !== null}
        title={pendingAction?.kind === 'delete' ? 'Hapus riwayat analisis?' : pendingAction?.title ?? ''}
        description={pendingAction?.kind === 'delete' ? `Riwayat ${pendingAction.item.targetRole} akan disembunyikan dari akunmu. Data transaksi tetap disimpan untuk keamanan dan audit.` : pendingAction?.description ?? ''}
        confirmLabel={pendingAction?.kind === 'delete' ? 'Ya, hapus riwayat' : pendingAction?.confirmLabel ?? 'Lanjutkan'}
        variant={pendingAction?.kind === 'delete' ? 'danger' : 'info'}
        busy={pendingAction?.kind === 'delete' && deletingId === pendingAction.item.id}
        details={pendingAction?.kind === 'navigate' && pendingAction.item ? <div className="flex items-center justify-between gap-3"><span className="font-semibold text-[color:var(--hx-263756)]">{pendingAction.item.targetRole}</span><span className="rounded-full bg-white px-2 py-1 text-xs text-brand-700 ring-1 ring-[color:var(--hx-dce9fb)]">{pendingAction.item.score !== null ? `${pendingAction.item.score}/100` : statusMeta(pendingAction.item.status).label}</span></div> : undefined}
        onCancel={() => { if (!deletingId) setPendingAction(null) }}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
