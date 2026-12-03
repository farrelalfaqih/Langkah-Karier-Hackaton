'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LoaderCircle, LockKeyhole } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenCheck, Coins, Crown } from '@/components/ui/theme-icons'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type { PublicTryoutExam } from '@/features/tryouts/service'

type UnlockMethod = 'credit' | 'langkah_go' | 'free'

export function TryoutUnlockCard({ slug, title, accessType, hasLangkahGo, langkahGoExpiresAt, creditBalance, creditCost, listCreditCost, promotionActive, discountEndsAt }: {
  slug: string
  title: string
  accessType: PublicTryoutExam['accessType']
  hasLangkahGo: boolean
  langkahGoExpiresAt: string | null
  creditBalance: number
  creditCost: number
  listCreditCost: number
  promotionActive: boolean
  discountEndsAt: string | null
}) {
  const router = useRouter()
  const [unlockMethod, setUnlockMethod] = React.useState<UnlockMethod | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const enough = creditBalance >= creditCost
  const free = accessType === 'free'
  const includedInLangkahGo = accessType === 'premium'
  const canUseLangkahGo = includedInLangkahGo && hasLangkahGo

  async function unlock() {
    if (!unlockMethod) return
    setBusy(true); setError(null)
    try {
      const response = await fetch(`/api/tryouts/${slug}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: unlockMethod === 'free' ? 'automatic' : unlockMethod }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Modul belum dapat dibuka.')
      setUnlockMethod(null)
      router.refresh()
    } catch (cause) {
      setUnlockMethod(null)
      setError(cause instanceof Error ? cause.message : 'Modul belum dapat dibuka.')
    } finally {
      setBusy(false)
    }
  }

  const description = free
    ? <>Buka <strong>{title}</strong> secara gratis dan kerjakan ulang sesuai batas percobaan modul.</>
    : canUseLangkahGo
      ? <>Modul <strong>{title}</strong> termasuk dalam Langkah Go aktifmu. Kamu juga dapat membelinya dengan Kredit untuk mendapatkan akses permanen.</>
      : includedInLangkahGo
        ? <>Buka <strong>{title}</strong> secara permanen dengan {creditCost} Kredit, atau aktifkan Langkah Go untuk mengaksesnya selama paket aktif.</>
        : <>Modul <strong>{title}</strong> merupakan paket Eksklusif Kredit. Gunakan {creditCost} Kredit satu kali untuk mendapatkan akses permanen.</>

  const confirmDescription = unlockMethod === 'langkah_go'
    ? `Modul ${title} akan dapat digunakan selama paket Langkah Go aktif. Kreditmu tidak dipotong.`
    : unlockMethod === 'free'
      ? `Paket ${title} gratis dan dapat langsung kamu buka.`
      : `${creditCost} Kredit akan dipotong satu kali. Paket ${title} kemudian menjadi milikmu secara permanen.`

  return <>
    <section className="overflow-hidden rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white shadow-[0_14px_42px_rgba(42,79,132,.07)]">
      <div className="bg-[linear-gradient(115deg,var(--hx-edf5ff),var(--hx-ffffff)_62%,var(--hx-f0fff9))] p-7 sm:p-10">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-[color:var(--hx-1764ee)] shadow-sm"><LockKeyhole className="h-7 w-7" /></span>
        <h2 className="mt-5 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Buka modul untuk mulai latihan</h2>
        <p className="mt-3 max-w-3xl leading-7 text-[color:var(--hx-607596)]">{description}</p>
      </div>
      <div className={`grid gap-4 p-7 sm:p-10 ${includedInLangkahGo ? 'sm:grid-cols-2' : 'sm:grid-cols-1 max-w-xl'}`}>
        <div className="rounded-2xl border border-[color:var(--hx-e1eaf6)] p-5">
          <Coins className="h-5 w-5 text-[color:var(--hx-1764ee)]" />
          <p className="mt-3 text-xs font-bold text-[color:var(--hx-7083a0)]">{free ? 'Akses gratis' : `Beli permanen · ${creditCost} Kredit`}</p>
          {promotionActive && <p className="mt-1 text-xs font-bold text-[color:var(--hx-8a9ab0)] line-through">{listCreditCost} Kredit</p>}
          <p className="mt-1 text-xl font-extrabold text-[color:var(--hx-091b4a)]">{free ? 'Gratis' : `${creditCost} Kredit · Akses permanen`}</p>
          {promotionActive && discountEndsAt && <p className="mt-1 text-[11px] font-semibold text-emerald-700">Promo sampai {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(discountEndsAt))} WIB</p>}
        </div>
        {includedInLangkahGo && (
          <div className="rounded-2xl border border-[color:var(--hx-e1eaf6)] p-5">
            <Crown className="h-5 w-5 text-[color:var(--hx-1764ee)]" />
            <p className="mt-3 text-xs font-bold text-[color:var(--hx-7083a0)]">Langkah Go</p>
            <p className="mt-1 text-sm font-extrabold text-[color:var(--hx-091b4a)]">Termasuk Langkah Go · akses selama paket aktif</p>
            {canUseLangkahGo && langkahGoExpiresAt && <p className="mt-1 text-[11px] text-[color:var(--hx-7184a1)]">Paket aktif sampai {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(langkahGoExpiresAt))}</p>}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-[color:var(--hx-edf2f8)] px-7 py-6 sm:px-10">
        {free && <button type="button" onClick={() => setUnlockMethod('free')} disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-extrabold text-white disabled:opacity-60"><BookOpenCheck className="h-4 w-4" />Buka paket gratis</button>}
        {canUseLangkahGo && <button type="button" onClick={() => setUnlockMethod('langkah_go')} disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-extrabold text-white disabled:opacity-60"><Crown className="h-4 w-4" />Gunakan Langkah Go</button>}
        {!free && enough && <button type="button" onClick={() => setUnlockMethod('credit')} disabled={busy} className={`${canUseLangkahGo ? 'border border-[color:var(--hx-bfd3f1)] bg-white text-[color:var(--hx-1764ee)]' : 'bg-[color:var(--hx-1764ee)] text-white'} inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 font-extrabold disabled:opacity-60`}><Coins className="h-4 w-4" />Beli permanen · {creditCost} Kredit</button>}
        {!free && !enough && <Link href="/dashboard/saldo" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-extrabold text-white">Tambah Kredit</Link>}
        {includedInLangkahGo && !hasLangkahGo && <Link href="/dashboard/saldo#paket-langkah-go" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-bfd3f1)] bg-white px-6 font-extrabold text-[color:var(--hx-1764ee)]"><Crown className="h-4 w-4" />Lihat Langkah Go</Link>}
        <Link href="/dashboard/tryout" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[color:var(--hx-cad9ee)] px-6 font-bold text-[color:var(--hx-24466f)]">Pilih modul lain</Link>
      </div>
      {busy && <p className="mx-7 mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--hx-607596)] sm:mx-10"><LoaderCircle className="h-4 w-4 animate-spin" />Sedang membuka modul...</p>}
      {error && <p role="alert" className="mx-7 mb-7 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:mx-10">{error}</p>}
    </section>
    <ConfirmationDialog open={unlockMethod !== null} variant="info" title={unlockMethod === 'langkah_go' ? 'Gunakan akses Langkah Go?' : 'Buka paket tryout?'} description={confirmDescription} confirmLabel={unlockMethod === 'langkah_go' ? 'Gunakan Langkah Go' : unlockMethod === 'free' ? 'Buka Paket Gratis' : `Gunakan ${creditCost} Kredit`} cancelLabel="Kembali" busy={busy} onCancel={() => setUnlockMethod(null)} onConfirm={unlock} />
  </>
}
