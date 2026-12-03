'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckIcon,
  LoaderCircleIcon,
  XIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'

export function AdminShareActions({
  analysisId,
}: {
  analysisId: string
}) {
  const router = useRouter()

  const [reason, setReason] = React.useState('')
  const [loading, setLoading] = React.useState<
    'approve' | 'reject' | null
  >(null)
  const [error, setError] = React.useState<string | null>(null)

  async function act(action: 'approve' | 'reject') {
    if (
      action === 'reject' &&
      reason.trim().length < 3
    ) {
      setError('Tuliskan alasan penolakan terlebih dahulu.')
      return
    }

    setLoading(action)
    setError(null)

    try {
      const response = await fetch(
        `/api/admin/analyses/${analysisId}/share`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            action,
            reason: reason.trim() || undefined,
          }),
        },
      )

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          body?.error ??
            'Gagal memperbarui status share.',
        )
      }

      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui status share.',
      )
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
        Review Share Instagram
      </p>

      <h3 className="mt-1 text-base font-bold text-amber-950">
        Bukti share menunggu verifikasi
      </h3>

      <p className="mt-1 text-sm leading-6 text-amber-900/75">
        Periksa screenshot bukti share sebelum menyetujui
        atau menolaknya.
      </p>

      {error && (
        <p className="mt-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      <label
        htmlFor={`share-reason-${analysisId}`}
        className="mt-4 block text-xs font-semibold text-neutral-700"
      >
        Alasan jika ditolak
      </label>

      <textarea
        id={`share-reason-${analysisId}`}
        rows={2}
        value={reason}
        onChange={(event) =>
          setReason(event.target.value)
        }
        placeholder="Contoh: screenshot tidak menunjukkan share Instagram."
        disabled={loading !== null}
        className="mt-1.5 w-full resize-none rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => act('approve')}
          disabled={loading !== null}
        >
          {loading === 'approve' ? (
            <LoaderCircleIcon className="h-4 w-4 animate-spin" />
          ) : (
            <CheckIcon className="h-4 w-4" />
          )}

          {loading === 'approve'
            ? 'Memverifikasi...'
            : 'Setujui Share'}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => act('reject')}
          disabled={loading !== null}
          className="border-red-200 text-red-700 hover:bg-red-50"
        >
          {loading === 'reject' ? (
            <LoaderCircleIcon className="h-4 w-4 animate-spin" />
          ) : (
            <XIcon className="h-4 w-4" />
          )}

          {loading === 'reject'
            ? 'Menolak...'
            : 'Tolak Share'}
        </Button>
      </div>
    </div>
  )
}
