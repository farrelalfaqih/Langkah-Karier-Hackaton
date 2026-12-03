'use client'

import * as React from 'react'
import { LoaderCircleIcon, MinusIcon, PlusIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CoinsIcon } from '@/components/ui/theme-icons'

import {
  CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE,
  MAX_CUSTOM_ANALYSIS_CREDITS,
  MIN_CUSTOM_ANALYSIS_CREDITS,
} from '@/features/wallet/lib/config'
import { PurchaseConfirmationDialog } from './PurchaseConfirmationDialog'

const rupiah = (value: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
}).format(value)

export function CustomCreditCheckoutForm({ unitPrice }: { unitPrice: number }) {
  const [rawQuantity, setRawQuantity] = React.useState('5')
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const parsedQuantity = Number(rawQuantity)
  const quantity = Number.isSafeInteger(parsedQuantity) ? parsedQuantity : 0
  const isValid = quantity >= MIN_CUSTOM_ANALYSIS_CREDITS && quantity <= MAX_CUSTOM_ANALYSIS_CREDITS

  function changeQuantity(next: number) {
    setRawQuantity(String(Math.min(MAX_CUSTOM_ANALYSIS_CREDITS, Math.max(MIN_CUSTOM_ANALYSIS_CREDITS, next))))
    setError(null)
  }

  async function checkout() {
    if (!isValid) {
      setError(`Masukkan ${MIN_CUSTOM_ANALYSIS_CREDITS}–${MAX_CUSTOM_ANALYSIS_CREDITS} kredit.`)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/billing/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productCode: CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE,
          creditQuantity: quantity,
          idempotencyKey: crypto.randomUUID(),
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Pembayaran belum dapat dibuat.')
      if (!body?.order?.paymentLink) throw new Error('Tautan pembayaran belum tersedia.')
      window.location.assign(body.order.paymentLink)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pembayaran belum dapat dibuat.')
      setConfirmOpen(false)
      setLoading(false)
    }
  }

  return <div className="mt-4 rounded-2xl border border-[color:var(--hx-dce7f6)] bg-[color:var(--hx-f9fbff)] p-4">
    <div className="grid gap-4 md:grid-cols-[1fr_210px] md:items-end">
      <div>
        <label htmlFor="credit-quantity" className="text-sm font-bold text-[color:var(--hx-091b4a)]">Jumlah Kredit</label>
        <p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Masukkan jumlah sesuai kebutuhan. Minimum 5 dan maksimum 1.000 Kredit.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <div className="flex w-[180px] max-w-full shrink-0 items-center overflow-hidden rounded-xl border border-[color:var(--hx-cddbf0)] bg-white">
            <button type="button" aria-label="Kurangi satu kredit" onClick={() => changeQuantity(quantity - 1)} disabled={loading || quantity <= MIN_CUSTOM_ANALYSIS_CREDITS} className="grid h-10 w-10 shrink-0 place-items-center text-brand-700 hover:bg-brand-50 disabled:opacity-40"><MinusIcon className="h-4 w-4" /></button>
            <input id="credit-quantity" type="number" inputMode="numeric" min={MIN_CUSTOM_ANALYSIS_CREDITS} max={MAX_CUSTOM_ANALYSIS_CREDITS} step="1" value={rawQuantity} onChange={(event) => { setRawQuantity(event.target.value); setError(null) }} disabled={loading} className="h-10 min-w-0 flex-1 [appearance:textfield] border-x border-[color:var(--hx-dce7f6)] bg-transparent px-2 text-center text-base font-extrabold text-[color:var(--hx-091b4a)] outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
            <button type="button" aria-label="Tambah satu kredit" onClick={() => changeQuantity(quantity + 1)} disabled={loading || quantity >= MAX_CUSTOM_ANALYSIS_CREDITS} className="grid h-10 w-10 shrink-0 place-items-center text-brand-700 hover:bg-brand-50 disabled:opacity-40"><PlusIcon className="h-4 w-4" /></button>
          </div>
          <div className="flex flex-wrap gap-1.5">{[5, 10, 25, 50].map((value) => <button key={value} type="button" onClick={() => changeQuantity(value)} disabled={loading} className={`rounded-full border px-3 py-1.5 text-[10px] font-bold whitespace-nowrap ${quantity === value ? 'border-brand-600 bg-brand-600 text-white' : 'border-[color:var(--hx-cddbf0)] bg-white text-[color:var(--hx-536785)] hover:border-brand-300'}`}>{value} Kredit</button>)}</div>
        </div>
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[color:var(--hx-e1eaf7)]">
        <p className="text-[10px] font-semibold text-[color:var(--hx-607ca7)]">Total pembayaran</p>
        {isValid && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-xs text-[color:var(--hx-8a9ab0)] line-through">{rupiah(quantity * unitPrice * 2)}</span>
            <span className="rounded-full bg-emerald-50 px-1.5 py-0.2 text-[9px] font-bold text-emerald-700">Hemat 50%</span>
          </div>
        )}
        <p className="mt-0.5 text-2xl font-extrabold text-[color:var(--hx-091b4a)]">{isValid ? rupiah(quantity * unitPrice) : '—'}</p>
        <p className="mt-1 text-[10px] font-semibold text-emerald-700">
          {isValid ? `Hemat ${rupiah(quantity * unitPrice)} (${quantity} × ${rupiah(unitPrice)})` : 'Jumlah Kredit belum valid'}
        </p>
      </div>
    </div>

    <button type="button" onClick={() => setConfirmOpen(true)} disabled={loading || !isValid} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60">
      {loading ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <CoinsIcon className="h-4 w-4" />}
      {loading ? 'Menyiapkan pembayaran...' : `Beli ${isValid ? quantity : 0} Kredit — ${isValid ? rupiah(quantity * unitPrice) : '—'}`}
    </button>
    {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    <PurchaseConfirmationDialog open={confirmOpen} productName={`${quantity} Kredit`} amount={isValid ? rupiah(quantity * unitPrice) : '—'} description={`${quantity} kredit dengan harga ${rupiah(unitPrice)} per kredit.`} loading={loading} onCancel={() => setConfirmOpen(false)} onConfirm={checkout} />
  </div>
}
