'use client'

import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { BadgeCheckIcon, CheckCircle2Icon } from '@/components/ui/illustrated-icons'
import { GoogleIcon } from './shared'

interface GoogleConnectionSectionProps {
  email: string
  initialLinked: boolean
  hasPassword: boolean
}

export function GoogleConnectionSection({
  email,
  initialLinked,
  hasPassword,
}: GoogleConnectionSectionProps) {
  const [googleLinked, setGoogleLinked] = React.useState(initialLinked)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [googleBusy, setGoogleBusy] = React.useState(false)
  const [googleMessage, setGoogleMessage] = React.useState<string | null>(null)
  const [googleError, setGoogleError] = React.useState<string | null>(null)

  async function confirmGoogleUnlink() {
    setGoogleBusy(true)
    setGoogleError(null)
    setGoogleMessage(null)

    try {
      const response = await fetch('/api/account/google', {
        method: 'DELETE',
      })
      const result = await response.json() as { error?: string; message?: string }

      if (!response.ok) {
        setGoogleError(result.error ?? 'Tautan Google gagal diputus.')
        setConfirmOpen(false)
        return
      }

      setGoogleLinked(false)
      setGoogleMessage(result.message ?? 'Tautan akun Google berhasil diputus.')
      setConfirmOpen(false)
    } catch {
      setGoogleError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmOpen(false)
    } finally {
      setGoogleBusy(false)
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)] sm:p-7">
        <div className="flex items-start gap-4">
          <span className="icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--hx-e9f2ff)] text-brand-700"><GoogleIcon /></span>
          <div>
            <h2 className="text-xl font-extrabold text-[color:var(--hx-142754)] sm:text-2xl">Akun Google</h2>
            <p className="mt-1 text-sm text-[color:var(--hx-6b7c98)]">Tautkan akun Google untuk masuk lebih cepat tanpa mengetik password.</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-xl border border-[color:var(--hx-dce6f3)] bg-[color:var(--hx-f8fafd)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm"><GoogleIcon /></span>
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-21345b)]">
                Google
                {googleLinked
                  ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"><BadgeCheckIcon className="h-3.5 w-3.5" />Tertaut</span>
                  : <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-bold text-neutral-500">Belum tertaut</span>}
              </p>
              <p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">
                {googleLinked
                  ? 'Kamu bisa masuk memakai akun Google ini atau email dan password.'
                  : `Menautkan akan memakai email Google yang cocok dengan ${email}.`}
              </p>
            </div>
          </div>

          {googleLinked ? (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={googleBusy}
              className="min-h-11 shrink-0 rounded-xl border border-red-200 bg-white px-5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
            >
              Putuskan Tautan
            </button>
          ) : (
            <a
              href="/api/auth/google/start?next=%2Fdashboard%2Fprofil"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-brand-700"
            >
              <GoogleIcon />
              Hubungkan Akun Google
            </a>
          )}
        </div>

        {!hasPassword && (
          <p className="mt-3 text-xs leading-5 text-amber-700">
            Akunmu belum memakai password. Setel password di bagian bawah agar tetap bisa masuk walau tanpa Google — dan agar tautan Google bisa diputus kapan saja.
          </p>
        )}

        {googleMessage && <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2Icon className="h-4 w-4" />{googleMessage}</p>}
        {googleError && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{googleError}</p>}
      </section>

      <ConfirmationDialog
        open={confirmOpen}
        variant="security"
        title="Putuskan tautan Google?"
        description="Tautan Google akan dihapus dari akunmu. Kamu tetap bisa masuk memakai email dan password, dan bisa menautkan Google lagi kapan saja."
        confirmLabel="Ya, Putuskan Tautan"
        busy={googleBusy}
        details={<span className="text-xs leading-5">Masuk dengan Google tidak akan berfungsi sampai kamu menautkannya kembali.</span>}
        onCancel={() => !googleBusy && setConfirmOpen(false)}
        onConfirm={confirmGoogleUnlink}
      />
    </>
  )
}
