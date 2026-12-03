'use client'

import * as React from 'react'
import { LoaderCircleIcon } from 'lucide-react'

import type { GoPlanCode } from '@/features/wallet/lib/go-plans'
import { PurchaseConfirmationDialog } from './PurchaseConfirmationDialog'

export function ProductCheckoutButton({ productCode, label, productName, amount, description, className = '' }: {
  productCode: GoPlanCode | 'ANALYSIS_CREDIT_5' | 'ANALYSIS_CREDIT_10'
  label: string
  productName: string
  amount: string
  description: string
  className?: string
}) {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function checkout() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/billing/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productCode, idempotencyKey: crypto.randomUUID() }),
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

  return <div>
    <button type="button" onClick={() => setConfirmOpen(true)} disabled={loading} className={`inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60 ${className}`}>
      {loading && <LoaderCircleIcon className="h-4 w-4 animate-spin" />}{loading ? 'Menyiapkan...' : label}
    </button>
    {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    <PurchaseConfirmationDialog open={confirmOpen} productName={productName} amount={amount} description={description} loading={loading} onCancel={() => setConfirmOpen(false)} onConfirm={checkout} />
  </div>
}
