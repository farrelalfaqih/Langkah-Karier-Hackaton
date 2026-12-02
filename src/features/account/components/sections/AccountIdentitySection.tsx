'use client'

import * as React from 'react'
import { InfoIcon } from 'lucide-react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { BadgeCheckIcon, CheckCircle2Icon, MailIcon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import { formatDate, PasswordField } from './shared'

interface AccountIdentitySectionProps {
  email: string
  emailVerified: boolean
  savedFullName: string
  initialPendingEmail: { email: string; expiresAt: string } | null
  onProfileUpdated: (update: { fullName: string; updatedAt?: string }) => void
}

export function AccountIdentitySection({
  email,
  emailVerified,
  savedFullName,
  initialPendingEmail,
  onProfileUpdated,
}: AccountIdentitySectionProps) {
  const [fullName, setFullName] = React.useState(savedFullName)
  const [newEmail, setNewEmail] = React.useState('')
  const [emailPassword, setEmailPassword] = React.useState('')
  const [pendingEmail, setPendingEmail] = React.useState(initialPendingEmail)
  const [confirmation, setConfirmation] = React.useState<'name' | 'email' | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [nameMessage, setNameMessage] = React.useState<string | null>(null)
  const [nameError, setNameError] = React.useState<string | null>(null)
  const [emailMessage, setEmailMessage] = React.useState<string | null>(null)
  const [emailError, setEmailError] = React.useState<string | null>(null)

  function requestNameChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNameError(null)
    setNameMessage(null)

    const normalizedName = fullName.trim().replace(/\s+/g, ' ')
    if (normalizedName.length < 2) {
      setNameError('Nama lengkap minimal 2 karakter.')
      return
    }
    if (normalizedName.length > 100) {
      setNameError('Nama lengkap maksimal 100 karakter.')
      return
    }
    if (normalizedName === savedFullName) {
      setNameError('Nama baru sama dengan nama yang sedang digunakan.')
      return
    }

    setFullName(normalizedName)
    setConfirmation('name')
  }

  function requestEmailChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailError(null)
    setEmailMessage(null)

    if (!newEmail.trim() || !emailPassword) {
      setEmailError('Isi email baru dan password saat ini terlebih dahulu.')
      return
    }
    if (newEmail.trim().toLowerCase() === email.toLowerCase()) {
      setEmailError('Email baru harus berbeda dari email saat ini.')
      return
    }

    setConfirmation('email')
  }

  async function confirmNameChange() {
    setBusy(true)
    setNameError(null)

    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName }),
      })
      const result = await response.json() as {
        error?: string
        message?: string
        fullName?: string
        updatedAt?: string
      }

      if (!response.ok || !result.fullName) {
        setNameError(result.error ?? 'Nama lengkap gagal diperbarui.')
        setConfirmation(null)
        return
      }

      setFullName(result.fullName)
      onProfileUpdated({ fullName: result.fullName, updatedAt: result.updatedAt })
      setNameMessage(result.message ?? 'Nama lengkap berhasil diperbarui.')
      setConfirmation(null)
    } catch {
      setNameError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmation(null)
    } finally {
      setBusy(false)
    }
  }

  async function confirmEmailChange() {
    setBusy(true)
    setEmailError(null)

    try {
      const response = await fetch('/api/account/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newEmail: newEmail.trim(),
          currentPassword: emailPassword,
        }),
      })
      const result = await response.json() as {
        error?: string
        message?: string
        pendingEmail?: string
        expiresAt?: string
      }

      if (!response.ok) {
        setEmailError(result.error ?? 'Permintaan perubahan email gagal.')
        setConfirmation(null)
        return
      }

      if (result.pendingEmail && result.expiresAt) {
        setPendingEmail({ email: result.pendingEmail, expiresAt: result.expiresAt })
      }
      setEmailMessage(result.message ?? 'Link konfirmasi sudah dikirim.')
      setNewEmail('')
      setEmailPassword('')
      setConfirmation(null)
    } catch {
      setEmailError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmation(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)] sm:p-7">
        <div className="flex items-start gap-4">
          <span className="icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--hx-e9f2ff)] text-brand-700"><UserRoundIcon className="icon-art h-7 w-7" /></span>
          <div>
            <h2 className="text-xl font-extrabold text-[color:var(--hx-142754)] sm:text-2xl">Informasi Akun</h2>
            <p className="mt-1 text-sm text-[color:var(--hx-6b7c98)]">Kelola informasi dasar yang digunakan di Langkah Karier.</p>
          </div>
        </div>

        <form onSubmit={requestNameChange} className="mt-7">
          <label htmlFor="full-name" className="mb-2 block text-sm font-bold text-[color:var(--hx-21345b)]">Nama Lengkap</label>
          <div className="flex min-h-12 items-center rounded-xl border border-[color:var(--hx-cfdbeb)] bg-white pl-4 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
            <UserRoundIcon className="mr-3 h-5 w-5" />
            <input id="full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" maxLength={100} className="min-w-0 flex-1 bg-transparent py-3 text-sm text-[color:var(--hx-21345b)] outline-none sm:text-base" />
            <button type="submit" className="m-1.5 min-h-10 shrink-0 rounded-lg bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-700">Simpan Nama</button>
          </div>
          <p className="mt-1.5 text-xs text-[color:var(--hx-8290a7)]">Nama ini akan ditampilkan pada profil dan area akunmu.</p>
          {nameMessage && <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2Icon className="h-4 w-4" />{nameMessage}</p>}
          {nameError && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{nameError}</p>}
        </form>

        <form onSubmit={requestEmailChange} className="mt-6">
          <label htmlFor="current-email" className="mb-2 block text-sm font-bold text-[color:var(--hx-21345b)]">Email Saat Ini</label>
          <div className="flex min-h-12 items-center rounded-xl border border-[color:var(--hx-d5dfed)] bg-[color:var(--hx-f8fafd)] px-4 text-[color:var(--hx-536783)]">
            <MailIcon className="mr-3 h-5 w-5" />
            <input id="current-email" value={email} readOnly className="w-full bg-transparent text-sm outline-none sm:text-base" />
            {emailVerified && <span className="ml-3 hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex"><BadgeCheckIcon className="h-3.5 w-3.5" />Terverifikasi</span>}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label htmlFor="new-email" className="block">
              <span className="mb-2 block text-sm font-bold text-[color:var(--hx-21345b)]">Email Baru</span>
              <span className="flex min-h-12 items-center rounded-xl border border-[color:var(--hx-cfdbeb)] bg-white px-3.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
                <MailIcon className="mr-2.5 h-[18px] w-[18px] text-[color:var(--hx-667996)]" />
                <input id="new-email" type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} placeholder="nama@email.com" autoComplete="email" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[color:var(--hx-98a5b9)]" />
              </span>
            </label>
            <PasswordField id="email-current-password" label="Password Saat Ini" value={emailPassword} onChange={setEmailPassword} placeholder="Konfirmasi identitasmu" autoComplete="current-password" />
          </div>

          {pendingEmail && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-bold">Menunggu konfirmasi: {pendingEmail.email}</p>
              <p className="mt-1 text-xs leading-5">Link berlaku sampai {formatDate(pendingEmail.expiresAt)}. Email lama tetap digunakan sebelum link dibuka.</p>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[color:var(--hx-cfe1fb)] bg-[color:var(--hx-f1f7ff)] p-4 sm:flex-row sm:items-center">
            <InfoIcon className="h-6 w-6 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-brand-700">Konfirmasi diperlukan</p>
              <p className="mt-0.5 text-xs leading-5 text-[color:var(--hx-5f7395)]">Link dikirim ke email baru. Jika link gagal, kedaluwarsa, atau tidak dibuka, email lama tetap aktif dan bisa dipakai untuk masuk.</p>
            </div>
            <button type="submit" className="min-h-11 shrink-0 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-200 transition hover:bg-brand-700">Ubah Email</button>
          </div>

          {emailMessage && <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2Icon className="h-4 w-4" />{emailMessage}</p>}
          {emailError && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{emailError}</p>}
        </form>
      </section>

      <ConfirmationDialog
        open={confirmation === 'name'}
        variant="profile"
        title="Simpan perubahan nama?"
        description="Nama baru akan langsung digunakan pada profil dan tampilan akunmu."
        confirmLabel="Ya, Simpan Nama"
        busy={busy}
        details={<><span className="block text-xs font-semibold uppercase tracking-wide text-[color:var(--hx-71819b)]">Perubahan nama</span><span className="mt-1 block text-sm text-[color:var(--hx-647893)]"><span className="line-through">{savedFullName}</span> → <strong className="text-[color:var(--hx-21345b)]">{fullName}</strong></span></>}
        onCancel={() => !busy && setConfirmation(null)}
        onConfirm={confirmNameChange}
      />

      <ConfirmationDialog
        open={confirmation === 'email'}
        variant="email"
        title="Kirim konfirmasi email baru?"
        description="Pastikan alamat email baru sudah benar dan dapat kamu buka. Email akun belum langsung berubah."
        confirmLabel="Kirim Link Konfirmasi"
        busy={busy}
        details={<><span className="block text-xs font-semibold uppercase tracking-wide text-[color:var(--hx-71819b)]">Email baru</span><span className="mt-1 block break-all font-bold text-[color:var(--hx-21345b)]">{newEmail.trim()}</span><span className="mt-2 block text-xs leading-5">Email lama <strong>{email}</strong> tetap aktif sampai konfirmasi berhasil.</span></>}
        onCancel={() => !busy && setConfirmation(null)}
        onConfirm={confirmEmailChange}
      />
    </>
  )
}
