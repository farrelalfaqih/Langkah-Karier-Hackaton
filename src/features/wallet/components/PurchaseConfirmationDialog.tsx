'use client'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

export function PurchaseConfirmationDialog({
  open,
  productName,
  amount,
  description,
  loading,
  onCancel,
  onConfirm,
}: {
  open: boolean
  productName: string
  amount: string
  description: string
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <ConfirmationDialog
      open={open}
      variant="credit"
      title="Lanjut ke pembayaran?"
      description="Periksa kembali paket yang dipilih sebelum membuka halaman pembayaran."
      confirmLabel="Ya, Lanjut Bayar"
      cancelLabel="Batal"
      busy={loading}
      details={(
        <div>
          <p className="font-extrabold text-[color:var(--hx-091b4a)]">{productName}</p>
          <p className="mt-1 text-xs leading-5 text-[color:var(--hx-647893)]">{description}</p>
          <p className="mt-3 text-2xl font-extrabold text-brand-700">{amount}</p>
        </div>
      )}
      notice={(
        <>
          <strong className="block">Pembayaran diproses dengan aman</strong>
          <span className="mt-0.5 block text-xs text-emerald-700">Kredit atau paket aktif setelah pembayaran Duitku terkonfirmasi.</span>
        </>
      )}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )
}
