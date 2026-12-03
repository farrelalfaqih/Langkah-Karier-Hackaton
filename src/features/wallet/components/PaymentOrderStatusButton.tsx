'use client'

import * as React from 'react'
import { ExternalLinkIcon, LoaderCircleIcon, RefreshCwIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'

export function PaymentOrderStatusButton({ orderId, paymentLink = null, paymentExpired = false, autoCheck = false }: {
  orderId: string
  paymentLink?: string | null
  paymentExpired?: boolean
  autoCheck?: boolean
}) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)

  const check = React.useCallback(async () => {
    setLoading(true)
    setMessage(null)
    try {
      const response = await fetch(`/api/billing/orders/${encodeURIComponent(orderId)}/status`, { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Status belum dapat diperiksa.')
      if (body?.order?.status === 'fulfilled') {
        setMessage('Pembayaran berhasil. Produk sudah masuk ke akunmu.')
        router.refresh()
      } else if (body?.order?.status === 'expired') {
        setMessage('Pembayaran sudah kedaluwarsa.')
        router.refresh()
      } else if (body?.paymentLinkExpired || paymentExpired) {
        setMessage('Tautan pembayaran kedaluwarsa. Jika sudah membayar, konfirmasi masih dapat masuk. Jika belum, buat pesanan baru.')
      } else setMessage('Pembayaran masih menunggu konfirmasi.')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Status belum dapat diperiksa.')
    } finally {
      setLoading(false)
    }
  }, [orderId, paymentExpired, router])

  React.useEffect(() => { if (autoCheck) void check() }, [autoCheck, check])

  const canResume = Boolean(paymentLink)

  return <div className="flex flex-col items-end gap-2 text-right">
    {canResume && <a href={paymentLink ?? '#'} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700">
      <ExternalLinkIcon className="h-3.5 w-3.5" />Lanjutkan Pembayaran
    </a>}
    <button type="button" disabled={loading} onClick={check} className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 disabled:opacity-60">
      {loading ? <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" /> : <RefreshCwIcon className="h-3.5 w-3.5" />}Cek status
    </button>
    {paymentExpired && <p className="text-xs font-medium text-amber-700">Tautan pembayaran sudah kedaluwarsa.</p>}
    {message && <p className="mt-1 max-w-64 text-xs text-[color:var(--hx-647893)]">{message}</p>}
  </div>
}
