'use client'

import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { CheckCircle2Icon, LockKeyholeIcon } from '@/components/ui/illustrated-icons'
import { PasswordField } from './shared'

interface PasswordSecuritySectionProps {
  hasPassword: boolean
  onPasswordSet: () => void
}

export function PasswordSecuritySection({
  hasPassword,
  onPasswordSet,
}: PasswordSecuritySectionProps) {
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [passwordSetMessage, setPasswordSetMessage] = React.useState<string | null>(null)
  const [passwordSetError, setPasswordSetError] = React.useState<string | null>(null)

  function requestPasswordChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordError(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Lengkapi seluruh kolom password terlebih dahulu.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak sama.')
      return
    }

    setConfirmOpen(true)
  }

  async function confirmPasswordChangeRequest() {
    setBusy(true)
    setPasswordError(null)

    try {
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      })
      const result = await response.json() as { error?: string }

      if (!response.ok) {
        setPasswordError(result.error ?? 'Password gagal diperbarui.')
        setConfirmOpen(false)
        return
      }

      window.location.assign('/login?passwordChanged=1')
    } catch {
      setPasswordError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmOpen(false)
    } finally {
      setBusy(false)
    }
  }

  async function submitSetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordSetError(null)
    setPasswordSetMessage(null)

    if (!newPassword || !confirmPassword) {
      setPasswordSetError('Lengkapi password baru dan konfirmasinya.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordSetError('Password minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordSetError('Konfirmasi password tidak sama.')
      return
    }

    setBusy(true)

    try {
      const response = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword, confirmPassword }),
      })
      const result = await response.json() as { error?: string }

      if (!response.ok) {
        setPasswordSetError(result.error ?? 'Password gagal dibuat.')
        return
      }

      onPasswordSet()
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSetMessage('Password berhasil dibuat. Sekarang kamu bisa masuk dengan email dan password.')
    } catch {
      setPasswordSetError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)] sm:p-7">
        <div className="flex items-start gap-4">
          <span className="icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--hx-e9f2ff)] text-brand-700"><LockKeyholeIcon className="icon-art h-7 w-7" /></span>
          <div>
            <h2 className="text-xl font-extrabold text-[color:var(--hx-142754)] sm:text-2xl">{hasPassword ? 'Ganti Password' : 'Setel Password'}</h2>
            <p className="mt-1 text-sm text-[color:var(--hx-6b7c98)]">
              {hasPassword
                ? 'Jaga keamanan akunmu dengan menggunakan password yang kuat.'
                : 'Buat password agar akunmu bisa diakses tanpa Google.'}
            </p>
          </div>
        </div>

        {hasPassword ? (
          <form onSubmit={requestPasswordChange} className="mt-7">
            <div className="grid gap-4 lg:grid-cols-3">
              <PasswordField id="current-password" label="Password Saat Ini" value={currentPassword} onChange={setCurrentPassword} placeholder="Password saat ini" autoComplete="current-password" />
              <PasswordField id="new-password" label="Password Baru" value={newPassword} onChange={setNewPassword} placeholder="Minimal 8 karakter" autoComplete="new-password" />
              <PasswordField id="confirm-password" label="Konfirmasi Password Baru" value={confirmPassword} onChange={setConfirmPassword} placeholder="Ulangi password baru" autoComplete="new-password" />
            </div>
            <p className="mt-3 text-xs leading-5 text-[color:var(--hx-71819b)]">Gunakan minimal 8 karakter. Kombinasi huruf, angka, dan simbol membuat password lebih kuat.</p>
            <div className="mt-5 flex justify-end">
              <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-brand-700"><LockKeyholeIcon className="h-4 w-4" />Perbarui Password</button>
            </div>
            {passwordError && <p role="alert" className="mt-3 text-right text-sm font-semibold text-red-600">{passwordError}</p>}
          </form>
        ) : (
          <form onSubmit={submitSetPassword} className="mt-7">
            <div className="grid gap-4 lg:grid-cols-2">
              <PasswordField id="new-password" label="Password Baru" value={newPassword} onChange={setNewPassword} placeholder="Minimal 8 karakter" autoComplete="new-password" />
              <PasswordField id="confirm-password" label="Konfirmasi Password Baru" value={confirmPassword} onChange={setConfirmPassword} placeholder="Ulangi password baru" autoComplete="new-password" />
            </div>
            <p className="mt-3 text-xs leading-5 text-[color:var(--hx-71819b)]">Setelah password dibuat, kamu bisa masuk memakai email dan password tanpa Google.</p>
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-brand-700 disabled:opacity-60"><LockKeyholeIcon className="h-4 w-4" />Buat Password</button>
            </div>
            {passwordSetMessage && <p role="status" className="mt-3 flex items-center justify-end gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2Icon className="h-4 w-4" />{passwordSetMessage}</p>}
            {passwordSetError && <p role="alert" className="mt-3 text-right text-sm font-semibold text-red-600">{passwordSetError}</p>}
          </form>
        )}
      </section>

      <ConfirmationDialog
        open={confirmOpen}
        variant="security"
        title="Perbarui password akun?"
        description="Setelah password berubah, seluruh sesi akan dikeluarkan untuk menjaga keamanan akunmu."
        confirmLabel="Ya, Perbarui Password"
        busy={busy}
        details={<span className="text-xs leading-5">Kamu perlu masuk kembali memakai password baru setelah proses selesai.</span>}
        onCancel={() => !busy && setConfirmOpen(false)}
        onConfirm={confirmPasswordChangeRequest}
      />
    </>
  )
}
