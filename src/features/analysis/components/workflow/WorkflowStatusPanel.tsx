'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeftIcon,
  CheckIcon,
  CircleIcon,
  ExternalLinkIcon,
  ImageIcon,
  LoaderCircleIcon,
  XIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { Clock3Icon, SparklesIcon } from '@/components/ui/theme-icons'
import { AlertTriangleIcon, BarChart3Icon, CheckCircle2Icon, FileTextIcon, LightbulbIcon, RefreshCwIcon, SendIcon, ShieldCheckIcon } from '@/components/ui/illustrated-icons'
import * as React from 'react'

import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { ShareProofUpload } from '@/features/analysis/components/ShareProofUpload'
import { getAnalysisFailurePresentation } from '@/features/analysis/lib/error-presentation'
import type { AnalysisRow } from '@/features/analysis/types/analysis.types'

const INSTAGRAM_POST_URL = process.env.NEXT_PUBLIC_INSTAGRAM_CAMPAIGN_URL || 'https://www.instagram.com/'
const INSTAGRAM_POSTER_PATH = '/images/illustrations/instagram-share-poster.png'

export function WorkflowStatusPanel({ analysis }: { analysis: AnalysisRow }) {
  const router = useRouter()
  const [shareProof, setShareProof] = React.useState<File | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [retrying, setRetrying] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [confirmation, setConfirmation] = React.useState<'share' | 'retry' | null>(null)
  const [retrySeconds, setRetrySeconds] = React.useState(0)
  const retryRequestKey = React.useRef(crypto.randomUUID())
  const failure = getAnalysisFailurePresentation(analysis.error_message)
  const creditQuantity = analysis.credit_quantity ?? 2
  const creditReleased = analysis.credit_usage_status === 'released'

  React.useEffect(() => {
    if (analysis.status !== 'failed' || failure.code !== 'AI_CAPACITY_ERROR') {
      setRetrySeconds(0)
      return
    }

    const retryAt = new Date(analysis.updated_at).getTime() + 60_000
    const updateCountdown = () => {
      setRetrySeconds(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)))
    }

    updateCountdown()
    const timer = window.setInterval(updateCountdown, 1000)
    return () => window.clearInterval(timer)
  }, [analysis.status, analysis.updated_at, failure.code])

  React.useEffect(() => {
    if (!['queued', 'processing'].includes(analysis.status)) return
    const timer = window.setInterval(() => router.refresh(), 5000)
    return () => window.clearInterval(timer)
  }, [analysis.status, router])

  async function submitShareProof(event: React.FormEvent) {
    event.preventDefault()
    if (!shareProof) return setError('Pilih screenshot bukti share terlebih dahulu.')
    setConfirmation('share')
  }

  async function confirmShareProof() {
    if (!shareProof) {
      setConfirmation(null)
      return setError('Pilih screenshot bukti share terlebih dahulu.')
    }
    setLoading(true)
    setError(null)
    const formData = new FormData()
    formData.append('proof', shareProof)
    try {
      const response = await fetch(`/api/analyses/${analysis.id}/share-proof`, { method: 'POST', body: formData })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Gagal mengirim bukti share.')
      setShareProof(null)
      setConfirmation(null)
      router.refresh()
    } catch (cause) {
      setConfirmation(null)
      setError(cause instanceof Error ? cause.message : 'Gagal mengirim bukti share.')
    } finally {
      setLoading(false)
    }
  }

  async function retryAnalysis() {
    setRetrying(true)
    setError(null)
    try {
      const response = await fetch(`/api/analyses/${analysis.id}/retry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idempotencyKey: retryRequestKey.current }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        if (response.status === 429 && typeof body?.retryAfterSeconds === 'number') {
          setRetrySeconds(Math.max(1, Math.ceil(body.retryAfterSeconds)))
        }
        throw new Error(body?.error ?? 'Gagal mencoba ulang analisis.')
      }
      setConfirmation(null)
      router.refresh()
    } catch (cause) {
      setConfirmation(null)
      setError(cause instanceof Error ? cause.message : 'Gagal mencoba ulang analisis.')
    } finally {
      retryRequestKey.current = crypto.randomUUID()
      setRetrying(false)
    }
  }

  if (analysis.status === 'cancelled') {
    return <StatusCard icon={XIcon} tone="neutral" title="Analisis telah dibatalkan" detail="Proses telah dihentikan dan file yang diunggah tidak lagi digunakan." action={<Link href="/dashboard/analisis-baru" className="inline-flex rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Mulai Analisis Baru</Link>} />
  }

  if (['awaiting_payment', 'waiting_verification'].includes(analysis.status)) {
    return <StatusCard icon={ShieldCheckIcon} tone="blue" title="Gunakan alur Kredit" detail="Alur pembayaran lama sudah tidak digunakan. Pembelian paket dan kredit sekarang diproses otomatis melalui Duitku." action={<div className="flex flex-wrap justify-center gap-2"><Link href="/dashboard/saldo" className="inline-flex rounded-lg border border-brand-300 bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-blue-50">Beli Kredit</Link><Link href="/dashboard/analisis-baru" className="inline-flex rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">Buat Analisis Baru</Link></div>} />
  }

  if (analysis.access_method === 'share' && analysis.status === 'awaiting_share') {
    return (
      <div className="space-y-4">
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        <div className="grid items-start gap-4 lg:grid-cols-[.95fr_1.05fr]">
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3"><span className="icon-tile flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--hx-e9f8f2)] text-emerald-600"><ImageIcon className="icon-art h-5 w-5" /></span><div><h2 className="text-base font-bold text-[color:var(--hx-091b4a)]">Poster Share Instagram</h2><p className="text-xs text-[color:var(--hx-607ca7)]">Buka posting resmi lalu bagikan di Instagram</p></div></div>
            <Link href={INSTAGRAM_POST_URL} target="_blank" rel="noopener noreferrer" className="mt-4 block overflow-hidden rounded-xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f7faff)] p-2 hover:border-brand-400"><Image src={INSTAGRAM_POSTER_PATH} alt="Poster kampanye Langkah Karier" width={430} height={540} className="mx-auto max-h-[430px] w-auto max-w-full rounded-lg object-contain" /></Link>
            <Link href={INSTAGRAM_POST_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700">Buka Postingan Instagram <ExternalLinkIcon className="h-4 w-4" /></Link>
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
            {analysis.share_status === 'rejected' && <div className="mb-4 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"><AlertTriangleIcon className="h-4 w-4 shrink-0" /><div><p className="font-bold">Bukti share belum dapat diverifikasi.</p><p className="mt-1">{analysis.share_rejection_reason || 'Unggah ulang screenshot yang lebih jelas.'}</p></div></div>}
            {analysis.share_status === 'pending_review' && <div className="mb-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><Clock3Icon className="h-4 w-4 shrink-0" /><p>Bukti share sudah diterima dan sedang diperiksa admin.</p></div>}
            <p className="text-sm font-semibold text-brand-700">Setelah membagikan posting Instagram</p><h2 className="mt-2 text-2xl font-bold text-[color:var(--hx-091b4a)]">Unggah screenshot bukti</h2><p className="mt-2 text-sm leading-5 text-[color:var(--hx-607ca7)]">Pastikan posting dan akun Instagram terlihat jelas.</p>
            <form onSubmit={submitShareProof} className="mt-5 space-y-3"><ShareProofUpload value={shareProof} onChange={setShareProof} disabled={loading} /><Button type="submit" size="lg" className="w-full rounded-xl bg-brand-600 text-sm font-semibold hover:bg-brand-700" disabled={!shareProof || loading}><SendIcon className="h-4 w-4" />{loading ? 'Mengirim bukti...' : 'Kirim Bukti Share'}</Button></form>
          </section>
        </div>
        <ConfirmationDialog open={confirmation === 'share'} variant="share" title="Kirim bukti share ini?" description="Pastikan akun, Story, dan konten Langkah Karier terlihat jelas. Setelah dikirim, bukti akan masuk ke antrean verifikasi admin." confirmLabel="Ya, kirim bukti" busy={loading} details={<p className="truncate font-semibold text-[color:var(--hx-263756)]">{shareProof?.name}</p>} onCancel={() => { if (!loading) setConfirmation(null) }} onConfirm={confirmShareProof} />
      </div>
    )
  }

  if (['queued', 'processing'].includes(analysis.status)) {
    return <ProcessingStatus analysis={analysis} />
  }

  if (analysis.status === 'failed') {
    return (
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_25%,var(--hx-eaf3ff)_0%,var(--hx-f8fbff)_38%,transparent_70%)] px-4 py-7 text-center sm:py-10">
          <div className="pointer-events-none absolute left-[18%] top-20 h-32 w-32 rounded-full bg-blue-100/30 blur-2xl" />
          <Image src="/images/illustrations/career-error-soft.webp" alt="" width={960} height={640} unoptimized className="relative mx-auto h-44 w-full max-w-lg object-contain sm:h-64" />
          <h2 className="mt-7 text-3xl font-black tracking-tight text-[color:var(--hx-091b4a)] sm:text-4xl">{failure.title}</h2>
          <p className="mx-auto mt-3 max-w-3xl text-sm leading-6 text-[color:var(--hx-607293)] sm:text-base">{failure.description}</p>

          {analysis.access_method === 'credit' && (creditReleased ? (
            <div className="mx-auto mt-5 flex max-w-xl items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-left">
              <CheckCircle2Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div><p className="text-sm font-extrabold text-emerald-950">{creditQuantity} Kredit telah dikembalikan</p><p className="mt-1 text-xs leading-5 text-emerald-800">Status pengembalian sudah tercatat. Percobaan ulang akan mereservasi {creditQuantity} Kredit kembali.</p></div>
            </div>
          ) : (
            <div className="mx-auto mt-5 flex max-w-xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-left">
              <Clock3Icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div><p className="text-sm font-extrabold text-amber-950">Status Kredit sedang diverifikasi</p><p className="mt-1 text-xs leading-5 text-amber-800">Sistem belum menemukan catatan pengembalian final. Jangan lakukan analisis ulang sampai saldo Kredit sudah kembali.</p></div>
            </div>
          ))}
        </section>

        <section className="grid overflow-hidden rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white shadow-[0_10px_30px_rgba(31,74,125,.04)] md:grid-cols-3">
          {failure.suggestions.map((suggestion, index) => {
            const SuggestionIcon = index === 0 ? FileTextIcon : index === 1 ? Clock3Icon : RefreshCwIcon
            return (
              <div key={suggestion.title} className="flex gap-4 border-b border-[color:var(--hx-e7edf6)] p-5 last:border-0 md:border-b-0 md:border-r md:last:border-r-0">
                <span className="icon-tile flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-brand-600"><SuggestionIcon className="icon-art h-6 w-6" /></span>
                <div><p className="text-sm font-extrabold text-[color:var(--hx-091b4a)]">{suggestion.title}</p><p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">{suggestion.detail}</p></div>
              </div>
            )
          })}
        </section>

        <div className="flex flex-col items-center gap-3">
          <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 font-mono text-[10px] font-semibold tracking-wide text-red-700">Kode: {failure.code}</p>
          {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
          {!analysis.cv_storage_path && <p className="text-xs font-semibold text-red-700">File CV lama sudah tidak tersedia. Silakan pilih CV kembali.</p>}
          <div className="flex w-full max-w-2xl flex-col gap-3 sm:flex-row">
            {analysis.cv_storage_path && analysis.access_method === 'credit' ? (
              <Button type="button" className="min-h-12 flex-1 rounded-xl bg-brand-600 text-sm font-semibold hover:bg-brand-700" onClick={() => setConfirmation('retry')} disabled={retrying || retrySeconds > 0 || !creditReleased}>
                <RefreshCwIcon className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
                {retrying ? 'Mencoba ulang...' : retrySeconds > 0 ? `Coba lagi dalam ${retrySeconds} dtk` : !creditReleased ? 'Menunggu pengembalian Kredit' : 'Coba Analisis Lagi'}
              </Button>
            ) : (
              <Link href="/dashboard/analisis-baru" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-700"><FileTextIcon className="h-4 w-4" />Pilih CV untuk Analisis Baru</Link>
            )}
            <Link href="/dashboard/riwayat" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-d7e2f1)] bg-white px-4 text-sm font-semibold text-[color:var(--hx-40547b)] transition hover:bg-[color:var(--hx-f5f8fc)]"><ArrowLeftIcon className="h-4 w-4" />Kembali ke Riwayat</Link>
          </div>
          <p className="flex items-center gap-2 text-xs text-[color:var(--hx-607ca7)]"><ShieldCheckIcon className="h-4 w-4 text-brand-600" />File CV dan data analisismu tetap disimpan dengan aman.</p>
        </div>

        <ConfirmationDialog
          open={confirmation === 'retry'}
          variant="retry"
          title="Coba analisis ulang?"
          description={`Sistem akan menggunakan file CV dan data sebelumnya. Saat analisis dimulai, ${creditQuantity} Kredit akan direservasi kembali.`}
          confirmLabel="Analisis Ulang"
          busy={retrying}
          details={<div className="flex items-center justify-between gap-4"><span className="text-xs text-[color:var(--hx-607ca7)]">Target posisi</span><strong className="text-right text-[color:var(--hx-263756)]">{analysis.target_role}</strong></div>}
          notice={<><strong className="block">File CV dan datamu tetap aman</strong><span className="mt-0.5 block text-xs text-emerald-700">Kredit otomatis dikembalikan jika layanan AI gagal.</span></>}
          onCancel={() => { if (!retrying) setConfirmation(null) }}
          onConfirm={retryAnalysis}
        />
      </div>
    )
  }

  return <StatusCard icon={SparklesIcon} tone="blue" title="Menyiapkan analisis" detail="Permintaan sedang disiapkan oleh sistem." />
}

function hasParsedCvCheckpoint(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return record.stage === 'cv_parsed' && typeof record.parsedCvText === 'string'
}

function ProcessingStatus({ analysis }: { analysis: AnalysisRow }) {
  const cvParsed = hasParsedCvCheckpoint(analysis.pipeline_state)
  const currentStage = analysis.status === 'queued' ? 0 : cvParsed ? 2 : 1
  const progress = analysis.status === 'queued' ? 18 : cvParsed ? 76 : 42
  const steps = [
    {
      title: 'Antrean aman',
      detail: 'Permintaan dan Kredit sudah direservasi',
      icon: ShieldCheckIcon,
    },
    {
      title: 'Membaca CV',
      detail: 'Mengekstrak informasi dari dokumen PDF',
      icon: FileTextIcon,
    },
    {
      title: 'Analisis mendalam',
      detail: 'Menilai isi, struktur, dan kecocokan posisi',
      icon: BarChart3Icon,
    },
    {
      title: 'Laporan siap',
      detail: 'Memvalidasi dan menyimpan rekomendasi',
      icon: CheckCircle2Icon,
    },
  ]

  const taskRows = [
    {
      label: 'Permintaan tersimpan dan Kredit direservasi',
      status: 'done' as const,
    },
    {
      label: 'Membaca PDF dan menyusun data CV',
      status: currentStage > 1 ? 'done' as const : currentStage === 1 ? 'active' as const : 'waiting' as const,
    },
    {
      label: 'Menilai isi, struktur, dan relevansi posisi',
      status: currentStage === 2 ? 'active' as const : 'waiting' as const,
    },
    {
      label: 'Memvalidasi dan menyimpan laporan akhir',
      status: 'waiting' as const,
    },
  ]

  const activeTitle = currentStage === 0
    ? 'Menunggu giliran pemrosesan...'
    : currentStage === 1
      ? 'Sedang membaca CV kamu...'
      : 'Sedang menganalisis isi CV...'
  const activeDetail = currentStage === 0
    ? 'Permintaanmu sudah aman dan akan segera diproses oleh Karsa.AI.'
    : currentStage === 1
      ? 'Karsa.AI sedang membaca dokumen dan menyusun informasi penting dari CV.'
      : 'Karsa.AI sedang menilai pengalaman, keahlian, struktur, dan kecocokan dengan posisi tujuan.'

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white px-4 py-5 shadow-[0_10px_30px_rgba(31,74,125,.04)] sm:px-6">
        <div className="relative grid gap-5 md:grid-cols-4 md:gap-3">
          <div className="pointer-events-none absolute left-[8%] right-[8%] top-8 hidden h-1 rounded-full bg-[color:var(--hx-e1e8f3)] md:block">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.min(100, (currentStage / 3) * 100)}%` }} />
          </div>
          {steps.map((step, index) => {
            const complete = index < currentStage
            const active = index === currentStage
            const Icon = step.icon
            return (
              <div key={step.title} className="relative z-10 flex items-start gap-3 md:flex-col md:items-center md:text-center">
                <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-8 border-white shadow-sm ${
                  active ? 'bg-brand-600 text-white' : complete ? 'bg-emerald-500 text-white' : 'bg-[color:var(--hx-e9eef7)] text-[color:var(--hx-607ca7)]'
                }`}>
                  {complete ? <CheckIcon className="h-6 w-6" /> : <Icon className={`h-6 w-6 ${active ? 'animate-pulse' : ''}`} />}
                </span>
                <div>
                  <p className={`text-sm font-extrabold ${active ? 'text-brand-700' : 'text-[color:var(--hx-091b4a)]'}`}>{index + 1}. {step.title}</p>
                  <p className="mt-1 text-[11px] leading-4 text-[color:var(--hx-607ca7)]">{step.detail}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className="rounded-2xl border border-[color:var(--hx-dce6f4)] bg-white p-5 shadow-[0_10px_30px_rgba(31,74,125,.04)] sm:p-7">
          <div className="flex items-center gap-4">
            <span className="icon-tile flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-50 text-brand-600">
              <LoaderCircleIcon className="icon-art h-9 w-9 animate-spin" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-[color:var(--hx-091b4a)]">{activeTitle}</h2>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-[color:var(--hx-647893)]">{activeDetail}</p>
                </div>
                <span className="text-3xl font-black text-brand-600">{progress}%</span>
              </div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-[color:var(--hx-e5edf9)]">
                <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-700" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3 border-t border-[color:var(--hx-edf1f7)] pt-5">
            {taskRows.map((task) => (
              <div key={task.label} className="flex items-center gap-3 text-sm">
                {task.status === 'done' ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white"><CheckIcon className="h-4 w-4" /></span>
                ) : task.status === 'active' ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-brand-500"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand-500" /></span>
                ) : (
                  <CircleIcon className="h-6 w-6 text-[color:var(--hx-c3cede)]" />
                )}
                <span className={`min-w-0 flex-1 ${task.status === 'waiting' ? 'text-[color:var(--hx-607ca7)]' : 'font-semibold text-[color:var(--hx-233657)]'}`}>{task.label}</span>
                <span className={`shrink-0 text-xs ${task.status === 'done' ? 'text-emerald-600' : task.status === 'active' ? 'font-semibold text-brand-600' : 'text-[color:var(--hx-91a0b5)]'}`}>
                  {task.status === 'done' ? 'Selesai' : task.status === 'active' ? 'Sedang diproses' : 'Menunggu'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-emerald-100 bg-[linear-gradient(145deg,var(--hx-f5fffb),var(--hx-eafbf5))] p-5 shadow-[0_10px_30px_rgba(31,74,125,.035)]">
            <h2 className="flex items-center gap-3 text-sm font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-white text-amber-500"><LightbulbIcon className="icon-art h-5 w-5" /></span>Tips Analisis CV</h2>
            <ul className="mt-4 space-y-3">
              {[
                'Informasi diri yang lengkap',
                'Pengalaman kerja atau organisasi',
                'Pendidikan terakhir',
                'Keahlian dan sertifikasi jika ada',
                'Deskripsi pekerjaan yang jelas',
              ].map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-xs leading-5 text-[color:var(--hx-40547b)]"><CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />{tip}</li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-[linear-gradient(145deg,var(--hx-f7fbff),var(--hx-edf5ff))] p-5 shadow-[0_10px_30px_rgba(31,74,125,.035)]">
            <h2 className="flex items-center gap-3 text-sm font-extrabold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-600"><ShieldCheckIcon className="icon-art h-5 w-5" /></span>Data kamu aman</h2>
            <p className="mt-3 pl-[52px] text-xs leading-5 text-[color:var(--hx-647893)]">File CV hanya digunakan untuk proses analisis dan tidak dibagikan kepada pihak lain.</p>
          </section>
        </aside>
      </div>

      <section className="flex items-start gap-3 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f5f9ff)] p-4 text-[color:var(--hx-40547b)]">
        <Clock3Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <div><p className="text-sm font-bold text-[color:var(--hx-233657)]">Hasil analisis akan tampil otomatis</p><p className="mt-1 text-xs leading-5">Kamu akan diarahkan ke halaman laporan setelah proses selesai. Hasilnya juga tetap tersimpan di riwayat analisismu.</p></div>
      </section>
    </div>
  )
}

function StatusCard({ icon: Icon, tone, title, detail, action, spin = false }: { icon: React.ComponentType<{ className?: string }>; tone: 'blue' | 'neutral'; title: string; detail: string; action?: React.ReactNode; spin?: boolean }) {
  return <section className={`rounded-2xl border p-8 text-center ${tone === 'blue' ? 'border-[color:var(--hx-dce9fb)] bg-white' : 'border-slate-200 bg-slate-50'}`}><Icon className={`mx-auto h-9 w-9 ${spin ? 'animate-spin' : ''} ${tone === 'blue' ? 'text-brand-600' : 'text-slate-500'}`} /><h2 className="mt-4 text-xl font-bold text-[color:var(--hx-091b4a)]">{title}</h2><p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-[color:var(--hx-607ca7)]">{detail}</p>{action && <div className="mt-5">{action}</div>}</section>
}
