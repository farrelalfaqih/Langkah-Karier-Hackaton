'use client'

import Link from 'next/link'
import { KeyRoundIcon, LoaderCircleIcon, LogOutIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { FileTextIcon, ShieldCheckIcon } from '@/components/ui/theme-icons'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

interface AdminUserActionsProps {
  userId: string
  email: string
  latestAnalysisId?: string
  isSelf: boolean
  isDeleted?: boolean
}

export function AdminUserActions({
  userId,
  email,
  latestAnalysisId,
  isSelf,
  isDeleted = false,
}: AdminUserActionsProps) {
  const [loading, setLoading] = React.useState<'reset' | 'sessions' | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState(false)
  const [confirmation, setConfirmation] = React.useState<'reset' | 'sessions' | null>(null)

  async function sendPasswordReset() {
    setLoading('reset')
    setMessage(null)
    setError(false)

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Gagal mengirim email reset password.')
      setConfirmation(null)
      setMessage('Instruksi reset password sudah dikirim.')
    } catch (caught) {
      setError(true)
      setMessage(caught instanceof Error ? caught.message : 'Gagal mengirim email reset password.')
    } finally {
      setLoading(null)
    }
  }

  async function revokeSessions() {
    if (isSelf) return

    setLoading('sessions')
    setMessage(null)
    setError(false)

    try {
      const response = await fetch(`/api/admin/users/${userId}/sessions`, {
        method: 'POST',
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Gagal mencabut sesi pengguna.')
      setConfirmation(null)
      setMessage('Semua sesi aktif pengguna sudah dicabut.')
    } catch (caught) {
      setError(true)
      setMessage(caught instanceof Error ? caught.message : 'Gagal mencabut sesi pengguna.')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        {latestAnalysisId ? (
          <Link href={`/dashboard/admin/analisis/${latestAnalysisId}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-brand-700 hover:bg-blue-100">
            <FileTextIcon className="h-4 w-4" />
            Lihat Analisis
          </Link>
        ) : (
          <span className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-400">
            <FileTextIcon className="h-4 w-4" />
            Belum Ada Analisis
          </span>
        )}

        <button type="button" onClick={() => setConfirmation('reset')} disabled={isDeleted || loading !== null} title={isDeleted ? 'Akun sudah dihapus dan tidak memiliki email aktif.' : undefined} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 px-3 text-xs font-semibold text-brand-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60">
          {loading === 'reset' ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <KeyRoundIcon className="h-4 w-4" />}
          Reset Password
        </button>

        <Link href="/dashboard/admin/pembayaran" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-100">
          <ShieldCheckIcon className="h-4 w-4" />
          Pusat Verifikasi
        </Link>

        <button type="button" onClick={() => setConfirmation('sessions')} disabled={isSelf || isDeleted || loading !== null} title={isSelf ? 'Sesi akun admin yang sedang digunakan tidak dapat dicabut dari sini.' : isDeleted ? 'Akun sudah dihapus.' : undefined} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50">
          {loading === 'sessions' ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <LogOutIcon className="h-4 w-4" />}
          {isSelf ? 'Sesi Saat Ini' : 'Cabut Semua Sesi'}
        </button>
      </div>

      {message && (
        <p className={`mt-3 rounded-lg px-3 py-2 text-[11px] ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
          {message}
        </p>
      )}

      <ConfirmationDialog
        open={confirmation === 'reset'}
        variant="email"
        title="Kirim email reset password?"
        description="Pengguna akan menerima tautan untuk membuat password baru. Password saat ini belum berubah sampai proses reset selesai."
        confirmLabel="Kirim Email Reset"
        cancelLabel="Batal"
        busy={loading === 'reset'}
        details={<p className="break-all font-semibold text-[color:var(--hx-263756)]">{email}</p>}
        onCancel={() => { if (!loading) setConfirmation(null) }}
        onConfirm={sendPasswordReset}
      />

      <ConfirmationDialog
        open={confirmation === 'sessions'}
        variant="sessions"
        title="Cabut semua sesi pengguna?"
        description="Pengguna akan dikeluarkan dari seluruh perangkat dan harus masuk kembali. Tindakan ini tidak mengubah password pengguna."
        confirmLabel="Ya, Cabut Semua Sesi"
        cancelLabel="Batal"
        busy={loading === 'sessions'}
        details={<p className="break-all font-semibold text-[color:var(--hx-263756)]">{email}</p>}
        onCancel={() => { if (!loading) setConfirmation(null) }}
        onConfirm={revokeSessions}
      />
    </div>
  )
}
