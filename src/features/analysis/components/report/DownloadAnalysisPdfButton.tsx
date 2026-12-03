'use client'

import { useRef, useState } from 'react'
import { DownloadIcon, LoaderCircleIcon } from 'lucide-react'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

export function DownloadAnalysisPdfButton({ analysisId, targetRole }: { analysisId: string; targetRole: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [started, setStarted] = useState(false)
  const inFlight = useRef(false)

  async function download() {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setError(''); setStarted(false)
    try {
      const response = await fetch(`/api/analyses/${encodeURIComponent(analysisId)}/pdf`, { cache: 'no-store', credentials: 'same-origin' })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(typeof data?.error === 'string' ? data.error : 'PDF belum berhasil diunduh. Silakan coba lagi.')
      }
      if (!response.headers.get('content-type')?.includes('application/pdf')) throw new Error('File laporan belum dapat diunduh. Silakan coba lagi.')
      const blob = await response.blob()
      if (!blob.size) throw new Error('File laporan kosong. Silakan coba lagi.')
      const offered = response.headers.get('content-disposition')?.match(/filename="([^"]+)"/i)?.[1]
      const filename = offered && /^[a-zA-Z0-9_.-]+\.pdf$/.test(offered) ? offered : `hasil-analisis-cv-${analysisId.slice(0, 8)}.pdf`
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = filename
      document.body.appendChild(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setOpen(false); setStarted(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Koneksi bermasalah. Silakan coba lagi.')
    } finally {
      inFlight.current = false; setBusy(false)
    }
  }

  return (
    <div className="print:hidden">
      <button type="button" disabled={busy} onClick={() => { setError(''); setStarted(false); setOpen(true) }}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <DownloadIcon className="h-4 w-4" />}
        Unduh Hasil Analisis PDF
      </button>
      {started && <p role="status" className="mt-2 text-xs text-emerald-700">Unduhan PDF telah dimulai.</p>}
      <ConfirmationDialog open={open} title="Unduh hasil analisis?" description="Laporan PDF dibuat dari hasil yang sudah tersimpan. Semua bagian laporan akan disertakan."
        variant="download" confirmLabel="Unduh PDF" busy={busy} onConfirm={download} onCancel={() => { if (!inFlight.current) setOpen(false) }}
        details={<><p className="font-bold text-[color:var(--hx-091b4a)]">{targetRole}</p><p className="mt-1">Format PDF - dapat disimpan atau dibagikan sesuai kebutuhan.</p>{error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}</>}
        notice={<><p className="font-bold">Tidak memakai kredit tambahan</p><p className="mt-1">AI tidak dijalankan ulang dan laporan asli tetap tersimpan di akunmu.</p></>} />
    </div>
  )
}
