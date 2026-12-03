'use client'

import * as React from 'react'
import Image from 'next/image'
import { CheckIcon, ExternalLinkIcon, ImageIcon, LoaderCircleIcon, UploadIcon } from 'lucide-react'
import { GiftIcon } from '@/components/ui/illustrated-icons'
import { useRouter } from 'next/navigation'

import { INSTAGRAM_POSTER_PATH, INSTAGRAM_POST_URL } from '@/features/analysis/lib/instagram-share'

type Claim = { status: string; rewardQuantity: number; rejectionReason: string | null; createdAt: Date | string } | null

export function ShareCampaignClaim({ latestClaim, rewardQuantity }: { latestClaim: Claim; rewardQuantity: number }) {
  const router = useRouter()
  const [file, setFile] = React.useState<File | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!file) return
    setLoading(true); setError(null)
    const form = new FormData(); form.append('proof', file)
    try {
      const response = await fetch('/api/wallet/campaigns/share/claim', { method: 'POST', body: form })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Bukti belum dapat dikirim.')
      setFile(null); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Bukti belum dapat dikirim.') }
    finally { setLoading(false) }
  }
  return <section className="relative h-full min-h-[180px] overflow-hidden rounded-[20px] border border-[color:var(--hx-dce7f6)] bg-gradient-to-br from-white via-white to-emerald-50 p-4 shadow-[0_8px_28px_rgba(27,75,145,.05)]">
    <div className="relative z-10 max-w-[76%]"><div className="flex items-start gap-3"><span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-edf4ff)] text-brand-600"><GiftIcon className="icon-art h-5 w-5" /></span><div><h2 className="font-extrabold text-[color:var(--hx-091b4a)]">Posting Story, dapatkan {rewardQuantity} Kredit</h2><p className="mt-1 text-xs leading-5 text-[color:var(--hx-5f718f)]">Bagikan konten Langkah Karier ke Instagram Story/SG, unggah screenshot, lalu Kredit masuk setelah diverifikasi.</p></div></div></div>

    <div className="relative z-10 mt-3 flex max-w-[78%] items-center gap-2 text-[9px] font-semibold text-[color:var(--hx-5f718f)]">
      {['Lihat konten', 'Posting Story', 'Unggah bukti'].map((label, index) => <React.Fragment key={label}><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">{index + 1}</span><span>{label}</span>{index < 2 && <span className="h-px flex-1 bg-[color:var(--hx-cfddf0)]" />}</React.Fragment>)}
    </div>

    {latestClaim?.status === 'pending_review' ? <p className="relative z-10 mt-3 max-w-[78%] rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">Bukti sedang ditinjau admin.</p> : latestClaim?.status === 'approved' ? <p className="relative z-10 mt-3 max-w-[78%] rounded-xl bg-emerald-100 p-3 text-xs font-semibold text-emerald-800"><CheckIcon className="mr-1 inline h-4 w-4" />Bukti disetujui. Bonus {latestClaim.rewardQuantity} Kredit sudah masuk.</p> : <form onSubmit={submit} className="relative z-10 mt-3">
      {latestClaim?.status === 'rejected' && <p className="mb-2 max-w-[78%] text-xs text-red-700">Ditolak: {latestClaim.rejectionReason || 'Bukti belum memenuhi ketentuan.'}</p>}
      {error && <p className="mb-2 max-w-[78%] text-xs text-red-700">{error}</p>}
      <div className="grid max-w-[86%] gap-2 sm:grid-cols-3">
        <a href={INSTAGRAM_POST_URL} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-300 bg-white px-2 py-2.5 text-[11px] font-bold text-brand-700"><ExternalLinkIcon className="h-3.5 w-3.5" />Lihat konten</a>
        <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-brand-300 bg-white px-2 py-2.5 text-center text-[11px] font-bold text-brand-700"><ImageIcon className="h-3.5 w-3.5" />{file ? 'Bukti dipilih' : 'Pilih screenshot'}<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
        <button disabled={!file || loading} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2 py-2.5 text-[11px] font-bold text-white disabled:opacity-50">{loading ? <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" /> : <UploadIcon className="h-3.5 w-3.5" />}Kirim bukti</button>
      </div>
      {file && <p className="mt-2 max-w-[86%] truncate text-[10px] text-[color:var(--hx-607ca7)]">{file.name}</p>}
    </form>}

    <div className="pointer-events-none absolute -bottom-5 -right-5 h-36 w-28 rotate-6 overflow-hidden rounded-[20px] border-4 border-white bg-white shadow-xl">
      <Image src={INSTAGRAM_POSTER_PATH} alt="Poster kampanye Langkah Karier" fill sizes="128px" className="object-cover object-top" />
    </div>
  </section>
}
