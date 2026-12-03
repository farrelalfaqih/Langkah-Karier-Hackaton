'use client'

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { PrinterIcon } from 'lucide-react'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

export function PrintAnalysisReportButton({ targetRole }: { targetRole: string }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  function printReport() {
    flushSync(() => { setOpen(false); setError('') })
    try {
      if (typeof window.print !== 'function') throw new Error('Browser ini belum mendukung cetak. Coba melalui menu cetak browser.')
      window.print()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Cetak belum dapat dibuka. Coba melalui menu cetak browser.')
    }
  }

  return (
    <div className="print:hidden">
      <button type="button" onClick={() => { setError(''); setOpen(true) }}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 transition hover:bg-brand-100">
        <PrinterIcon className="h-4 w-4" /> Cetak / Simpan PDF
      </button>
      {error && <p role="alert" className="mt-2 max-w-xs text-xs text-red-600">{error}</p>}
      <ConfirmationDialog open={open} variant="download" title="Cetak tampilan laporan?"
        description="Cetak laporan dengan tampilan seperti di website. Semua bagian review dibuka otomatis; menu dan tombol tidak ikut dicetak."
        confirmLabel="Buka cetak" onConfirm={printReport} onCancel={() => setOpen(false)}
        details={<><p className="font-bold text-[color:var(--hx-091b4a)]">{targetRole}</p><p className="mt-1">Pilih Simpan sebagai PDF di dialog cetak. Gunakan A4, aktifkan grafik latar belakang, dan matikan header/footer browser untuk hasil yang rapi.</p></>}
        notice={<><p className="font-bold">Tidak memakai kredit tambahan</p><p className="mt-1">Tidak menjalankan AI ulang atau mengubah isi laporan.</p></>} />
    </div>
  )
}
