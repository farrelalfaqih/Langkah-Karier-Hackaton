'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircleIcon, RefreshCwIcon, RotateCcwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AnalysisStatus } from '@/features/analysis/types/analysis.types'

interface AdminAnalysisActionsProps {
  analysisId: string
  status: AnalysisStatus
  updatedAt?: string | null
  compact?: boolean
}

const STUCK_UI_MINUTES = 5

function processingLooksStale(updatedAt?: string | null) {
  if (!updatedAt) return true
  const timestamp = new Date(updatedAt).getTime()
  if (!Number.isFinite(timestamp)) return true
  return Date.now() - timestamp >= STUCK_UI_MINUTES * 60_000
}

export function AdminAnalysisActions({
  analysisId,
  status,
  updatedAt,
  compact = false,
}: AdminAnalysisActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const staleProcessing = status === 'processing' && processingLooksStale(updatedAt)
  const actionable =
    status === 'failed' ||
    status === 'queued' ||
    staleProcessing

  if (!actionable) return null

  const label = status === 'failed'
    ? 'Coba Ulang Analisis'
    : status === 'queued'
      ? 'Jalankan Analisis'
      : 'Pulihkan & Coba Ulang'

  async function retry() {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/admin/analyses/${analysisId}/retry`, {
        method: 'POST',
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Gagal menjalankan ulang analisis.')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan ulang analisis.')
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  if (compact) {
    return (
      <div className="w-full">
        <button
          type="button"
          onClick={retry}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" /> : <RefreshCwIcon className="h-3.5 w-3.5" />}
          {loading ? 'Memproses...' : label}
        </button>
        {error && <p className="mt-1.5 max-w-[240px] text-[11px] leading-4 text-red-600">{error}</p>}
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Kontrol Admin</p>
          <h3 className="mt-1 text-base font-bold text-amber-950">
            {status === 'processing' ? 'Proses terlihat berhenti' : 'Analisis dapat dijalankan ulang'}
          </h3>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-amber-900/75">
            Admin dapat memulai ulang proses menggunakan file CV yang sama. Pengguna tidak perlu mengunggah CV kembali.
          </p>
          {error && <p className="mt-2 text-sm font-medium text-red-700">{error}</p>}
        </div>
        <Button type="button" onClick={retry} disabled={loading} className="shrink-0">
          {loading ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <RotateCcwIcon className="h-4 w-4" />}
          {loading ? 'Menjalankan...' : label}
        </Button>
      </div>
    </div>
  )
}
