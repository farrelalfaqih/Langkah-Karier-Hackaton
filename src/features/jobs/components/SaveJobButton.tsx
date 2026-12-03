'use client'

import Link from 'next/link'
import { Bookmark, LoaderCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function SaveJobButton({
  jobId,
  authenticated,
  initialSaved,
  loginHref,
  showLabel = false,
  refreshAfterChange = false,
}: {
  jobId: string
  authenticated: boolean
  initialSaved: boolean
  loginHref: string
  showLabel?: boolean
  refreshAfterChange?: boolean
}) {
  const router = useRouter()
  const [saved, setSaved] = useState(initialSaved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = saved ? 'Hapus dari simpanan' : 'Simpan lowongan'
  const buttonClass = showLabel
    ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-cdddf5)] bg-white px-4 text-sm font-semibold text-brand-700 transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60'
    : 'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[color:var(--hx-dce7f5)] bg-white text-[color:var(--hx-476890)] transition hover:border-[color:var(--hx-9dbce9)] hover:bg-blue-50 hover:text-[color:var(--hx-1764ee)] disabled:cursor-wait disabled:opacity-60'

  if (!authenticated) {
    return (
      <Link
        href={loginHref}
        aria-label="Masuk untuk menyimpan lowongan"
        title="Masuk untuk menyimpan lowongan"
        className={buttonClass}
      >
        <Bookmark className="h-4 w-4" />
        {showLabel && <span>Masuk untuk menyimpan</span>}
      </Link>
    )
  }

  async function toggleSaved() {
    if (busy) return

    setBusy(true)
    setError(null)

    try {
      const response = await fetch(`/api/jobs/${jobId}/save`, {
        method: saved ? 'DELETE' : 'POST',
        credentials: 'same-origin',
      })

      if (response.status === 401) {
        window.location.assign(loginHref)
        return
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Simpanan belum dapat diperbarui.')
      }

      setSaved(!saved)
      if (refreshAfterChange) router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Simpanan belum dapat diperbarui.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggleSaved}
        disabled={busy}
        aria-pressed={saved}
        aria-label={label}
        title={label}
        className={buttonClass}
      >
        {busy ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <Bookmark className={`h-4 w-4 ${saved ? 'fill-current text-[color:var(--hx-1764ee)]' : ''}`} />
        )}
        {showLabel && <span>{saved ? 'Tersimpan' : 'Simpan lowongan'}</span>}
      </button>
      {error && (
        <span role="alert" className={showLabel ? 'max-w-64 text-right text-xs text-red-600' : 'sr-only'}>
          {error}
        </span>
      )}
    </span>
  )
}
