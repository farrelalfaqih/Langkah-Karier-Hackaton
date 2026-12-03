'use client'

import * as React from 'react'
import { LoaderCircleIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { TicketIcon } from '@/components/ui/theme-icons'
import { GiftIcon, TicketPercentIcon } from '@/components/ui/illustrated-icons'
import { useRouter } from 'next/navigation'

export function VoucherRedeemForm() {
  const router = useRouter()
  const [code, setCode] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setLoading(true); setError(null); setMessage(null)
    try {
      const response = await fetch('/api/wallet/vouchers/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Voucher belum dapat ditukar.')
      setMessage(body.rewardType === 'langkah_go'
        ? `Langkah Go ${body.subscriptionDays ?? 30} hari dan ${body.credits ?? 0} Kredit berhasil ditambahkan.`
        : `${body.credits ?? 0} Kredit berhasil ditambahkan.`)
      setCode(''); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Voucher belum dapat ditukar.') }
    finally { setLoading(false) }
  }

  return <form onSubmit={submit} className="relative h-full min-h-[180px] overflow-hidden rounded-[20px] border border-[color:var(--hx-dce7f6)] bg-white p-4 shadow-[0_8px_28px_rgba(27,75,145,.05)]">
    <div className="relative z-10 flex items-start gap-3"><span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-edf4ff)] text-brand-600"><GiftIcon className="icon-art h-5 w-5" /></span><div><h2 className="font-extrabold text-[color:var(--hx-091b4a)]">Tukar kode voucher</h2><p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">Tukarkan kode promo menjadi Kredit atau akses Langkah Go.</p></div></div>
    <div className="relative z-10 mt-3 flex items-center rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3 focus-within:border-brand-500"><TicketIcon className="h-4 w-4 shrink-0 text-[color:var(--hx-6a7e9e)]" /><input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="Contoh: LK-ABCD-1234" className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-xs font-semibold uppercase outline-none" /></div>
    <button disabled={loading || code.trim().length < 6} className="relative z-10 mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_7px_18px_rgba(37,99,235,.18)] disabled:opacity-50">{loading && <LoaderCircleIcon className="h-4 w-4 animate-spin" />}Tukar</button>
    {message && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
    {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    <TicketPercentIcon className="absolute -bottom-10 left-1/2 h-24 w-24 -translate-x-1/2 rotate-[-8deg] text-brand-100/70" />
  </form>
}
