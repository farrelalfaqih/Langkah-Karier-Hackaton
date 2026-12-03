'use client'

import Link from 'next/link'
import { EyeIcon, EyeOffIcon, InfoIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { TrophyIcon } from '@/components/ui/theme-icons'
import { BadgeCheckIcon, CalendarDaysIcon, CheckCircle2Icon, CrownIcon, LockKeyholeIcon, MailIcon, ShieldCheckIcon, SmartphoneIcon, Trash2Icon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import * as React from 'react'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

interface ProfileSettingsFormProps {
  account: {
    fullName: string
    email: string
    emailVerified: boolean
    updatedAt: string
  }
  leaderboard?: {
    visible: boolean
    alias: string | null
  }
  plan: {
    name: string
    active: boolean
    validUntil: string | null
  }
  pendingEmail: {
    email: string
    expiresAt: string
  } | null
  googleAccount: {
    linked: boolean
    hasPassword: boolean
    available: boolean
  }
  googleNotice: {
    kind: 'connected' | 'error'
    message: string | null
  } | null
  creditBalance?: number
  isAdmin?: boolean
}

type ConfirmationKind = 'name' | 'email' | 'password' | 'google-unlink' | 'delete-account' | null

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  autoComplete: string
}) {
  const [visible, setVisible] = React.useState(false)

  return (
    <label htmlFor={id} className="block">
      <span className="mb-2 block text-sm font-bold text-[color:var(--hx-21345b)]">{label}</span>
      <span className="flex min-h-12 items-center rounded-xl border border-[color:var(--hx-cfdbeb)] bg-white px-3.5 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
        <LockKeyholeIcon className="mr-2.5 h-[18px] w-[18px] shrink-0 text-[color:var(--hx-667996)]" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="min-w-0 flex-1 bg-transparent text-sm text-[color:var(--hx-21345b)] outline-none placeholder:text-[color:var(--hx-98a5b9)]"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="ml-2 rounded-lg p-1.5 text-[color:var(--hx-667996)] hover:bg-[color:var(--hx-eef4fc)] hover:text-brand-700"
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
        >
          {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      </span>
    </label>
  )
}

export function ProfileSettingsForm({
  account,
  leaderboard = { visible: false, alias: null },
  plan,
  pendingEmail: initialPendingEmail,
  googleAccount,
  googleNotice,
  creditBalance = 0,
  isAdmin = false,
}: ProfileSettingsFormProps) {
  const [savedFullName, setSavedFullName] = React.useState(account.fullName)
  const [fullName, setFullName] = React.useState(account.fullName)
  const [savedLbVisible, setSavedLbVisible] = React.useState(leaderboard.visible)
  const [leaderboardVisible, setLeaderboardVisible] = React.useState(leaderboard.visible)
  const [savedLbAlias, setSavedLbAlias] = React.useState(leaderboard.alias ?? '')
  const [leaderboardAlias, setLeaderboardAlias] = React.useState(leaderboard.alias ?? '')
  const [lbBusy, setLbBusy] = React.useState(false)
  const [lbMessage, setLbMessage] = React.useState<string | null>(null)
  const [lbError, setLbError] = React.useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = React.useState(account.updatedAt)
  const [newEmail, setNewEmail] = React.useState('')
  const [emailPassword, setEmailPassword] = React.useState('')
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [confirmation, setConfirmation] = React.useState<ConfirmationKind>(null)
  const [busy, setBusy] = React.useState(false)
  const [nameMessage, setNameMessage] = React.useState<string | null>(null)
  const [nameError, setNameError] = React.useState<string | null>(null)
  const [emailMessage, setEmailMessage] = React.useState<string | null>(null)
  const [emailError, setEmailError] = React.useState<string | null>(null)
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = React.useState(initialPendingEmail)
  const [googleLinked, setGoogleLinked] = React.useState(googleAccount.linked)
  const [hasPassword, setHasPassword] = React.useState(googleAccount.hasPassword)
  const [googleBusy, setGoogleBusy] = React.useState(false)
  const [googleMessage, setGoogleMessage] = React.useState<string | null>(null)
  const [googleError, setGoogleError] = React.useState<string | null>(null)
  const [passwordSetMessage, setPasswordSetMessage] = React.useState<string | null>(null)
  const [passwordSetError, setPasswordSetError] = React.useState<string | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = React.useState('')
  const [deleteRequestBusy, setDeleteRequestBusy] = React.useState(false)
  const [deleteRequestMessage, setDeleteRequestMessage] = React.useState<string | null>(null)
  const [deleteRequestError, setDeleteRequestError] = React.useState<string | null>(null)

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

    if (newEmail.trim().toLowerCase() === account.email.toLowerCase()) {
      setEmailError('Email baru harus berbeda dari email saat ini.')
      return
    }

    setConfirmation('email')
  }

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

    setConfirmation('password')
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
        setConfirmation(null)
        return
      }

      window.location.assign('/login?passwordChanged=1')
    } catch {
      setPasswordError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmation(null)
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

      setHasPassword(true)
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSetMessage('Password berhasil dibuat. Sekarang kamu bisa masuk dengan email dan password.')
    } catch {
      setPasswordSetError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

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
        setConfirmation(null)
        return
      }

      setGoogleLinked(false)
      setGoogleMessage(result.message ?? 'Tautan akun Google berhasil diputus.')
      setConfirmation(null)
    } catch {
      setGoogleError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmation(null)
    } finally {
      setGoogleBusy(false)
    }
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

      setSavedFullName(result.fullName)
      setFullName(result.fullName)
      if (result.updatedAt) setUpdatedAt(result.updatedAt)
      setNameMessage(result.message ?? 'Nama lengkap berhasil diperbarui.')
      setConfirmation(null)
    } catch {
      setNameError('Tidak dapat terhubung ke layanan. Coba lagi.')
      setConfirmation(null)
    } finally {
      setBusy(false)
    }
  }

  async function submitLeaderboardSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLbError(null)
    setLbMessage(null)

    const normalizedAlias = leaderboardAlias.trim().replace(/\s+/g, ' ')

    if (leaderboardVisible && !normalizedAlias) {
      setLbError('Isi nama samaran (3–24 karakter) agar tampil di peringkat.')
      return
    }

    if (
      normalizedAlias.length > 0 &&
      (normalizedAlias.length < 3 ||
        normalizedAlias.length > 24 ||
        !/^[A-Za-z0-9 ._]+$/.test(normalizedAlias))
    ) {
      setLbError('Nama samaran 3–24 karakter dan hanya boleh berisi huruf, angka, spasi, titik, atau garis bawah.')
      return
    }

    setLbBusy(true)

    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leaderboardVisible,
          leaderboardAlias: normalizedAlias.length > 0 ? normalizedAlias : null,
        }),
      })
      const result = await response.json() as {
        error?: string
        message?: string
        leaderboardVisible?: boolean
        leaderboardAlias?: string | null
        updatedAt?: string
      }

      if (!response.ok) {
        setLbError(result.error ?? 'Pengaturan peringkat simulasi gagal disimpan.')
        return
      }

      const nextVisible = result.leaderboardVisible ?? leaderboardVisible
      const nextAlias = result.leaderboardAlias ?? ''
      setSavedLbVisible(nextVisible)
      setLeaderboardVisible(nextVisible)
      setSavedLbAlias(nextAlias)
      setLeaderboardAlias(nextAlias)
      if (result.updatedAt) setUpdatedAt(result.updatedAt)
      setLbMessage(result.message ?? 'Pengaturan peringkat simulasi berhasil diperbarui.')
    } catch {
      setLbError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setLbBusy(false)
    }
  }

  const initial = (savedFullName || account.email).charAt(0).toUpperCase()

  function openDeleteModal() {
    setDeleteConfirmText('')
    setDeleteRequestError(null)
    setDeleteRequestMessage(null)
    setConfirmation('delete-account')
  }

  async function confirmDeleteAccountRequest() {
    if (deleteConfirmText.trim() !== 'HAPUS') {
      return
    }

    setDeleteRequestBusy(true)
    setDeleteRequestError(null)

    try {
      const response = await fetch('/api/account/delete-request', {
        method: 'POST',
      })
      const result = (await response.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
      }

      if (!response.ok || !result.ok) {
        setDeleteRequestError(result.error ?? 'Permintaan hapus akun belum dapat diproses.')
        return
      }

      setConfirmation(null)
      setDeleteConfirmText('')
      setDeleteRequestMessage(
        `Link konfirmasi hapus akun telah dikirim ke ${account.email} dan berlaku selama 30 menit. Buka link tersebut untuk menyelesaikan penghapusan akun.`,
      )
    } catch {
      setDeleteRequestError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setDeleteRequestBusy(false)
    }
  }

  return (
    <>
      <div className="mx-auto max-w-[1540px] pb-8">
        <DashboardHero
          eyebrowIcon={<UserRoundIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
          eyebrow="Akun Langkah Karier"
          title="Profil Saya"
          description="Kelola informasi akun, tampilan leaderboard, dan keamanan akunmu agar pengalamanmu di Langkah Karier tetap lancar."
          quote="Pastikan data akunmu selalu terbaru dan aman!"
          illustration={{ src: '/images/illustrations/career-security-soft.webp', alt: '', width: 960, height: 640 }}
        />

        {googleNotice?.kind === 'connected' && (
          <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            Akun Google berhasil ditautkan. Sekarang kamu bisa masuk dengan Google atau email dan password.
          </div>
        )}

        {googleNotice?.kind === 'error' && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {googleNotice.message ?? 'Akun Google belum berhasil ditautkan.'}
          </div>
        )}

        <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-4">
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
                  <input id="current-email" value={account.email} readOnly className="w-full bg-transparent text-sm outline-none sm:text-base" />
                  {account.emailVerified && <span className="ml-3 hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex"><BadgeCheckIcon className="h-3.5 w-3.5" />Terverifikasi</span>}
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

            <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)] sm:p-7">
              <div className="flex items-start gap-4">
                <span className="icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[color:var(--hx-e9f2ff)] text-brand-700">
                  <TrophyIcon className="icon-art h-7 w-7" />
                </span>
                <div>
                  <h2 className="text-xl font-extrabold text-[color:var(--hx-142754)] sm:text-2xl">Peringkat simulasi</h2>
                  <p className="mt-1 text-sm text-[color:var(--hx-6b7c98)]">Atur tampilan namamu di papan peringkat simulasi tryout berjadwal.</p>
                </div>
              </div>

              <form onSubmit={submitLeaderboardSettings} className="mt-6 space-y-5">
                <div className="flex flex-col gap-3 rounded-xl border border-[color:var(--hx-dce6f3)] bg-[color:var(--hx-f8fafd)] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <label htmlFor="leaderboard-visible-toggle" className="text-sm font-bold text-[color:var(--hx-21345b)]">
                      Tampilkan saya di peringkat
                    </label>
                    <p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">
                      Jika dimatikan, kamu tetap ikut peringkat simulasi tetapi tampil sebagai &ldquo;Peserta anonim&rdquo;.
                    </p>
                  </div>
                  <button
                    id="leaderboard-visible-toggle"
                    type="button"
                    role="switch"
                    aria-checked={leaderboardVisible}
                    aria-label="Tampilkan saya di peringkat"
                    onClick={() => {
                      setLeaderboardVisible((prev) => !prev)
                      setLbMessage(null)
                      setLbError(null)
                    }}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition ${
                      leaderboardVisible
                        ? 'border-brand-600 bg-brand-600'
                        : 'border-[color:var(--hx-c6d4e7)] bg-[color:var(--hx-dce5f2)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        leaderboardVisible ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label htmlFor="leaderboard-alias" className="mb-2 block text-sm font-bold text-[color:var(--hx-21345b)]">
                    Nama samaran
                  </label>
                  <div className="flex min-h-12 items-center rounded-xl border border-[color:var(--hx-cfdbeb)] bg-white pl-4 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
                    <UserRoundIcon className="mr-3 h-5 w-5" />
                    <input
                      id="leaderboard-alias"
                      type="text"
                      value={leaderboardAlias}
                      onChange={(event) => setLeaderboardAlias(event.target.value)}
                      placeholder="Contoh: Pejuang_NIP"
                      maxLength={24}
                      className="min-w-0 flex-1 bg-transparent py-3 text-sm text-[color:var(--hx-21345b)] outline-none placeholder:text-[color:var(--hx-98a5b9)] sm:text-base"
                    />
                    <button
                      type="submit"
                      disabled={lbBusy}
                      className="m-1.5 min-h-10 shrink-0 rounded-lg bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
                    >
                      {lbBusy ? 'Menyimpan...' : 'Simpan'}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-[color:var(--hx-8290a7)]">
                    3–24 karakter: huruf, angka, spasi, titik, atau garis bawah.
                    {savedLbVisible && savedLbAlias ? ` Saat ini tampil sebagai "${savedLbAlias}".` : ' Saat ini tampil sebagai "Peserta anonim".'}
                  </p>
                </div>

                {lbMessage && (
                  <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                    <CheckCircle2Icon className="h-4 w-4" />
                    {lbMessage}
                  </p>
                )}
                {lbError && (
                  <p role="alert" className="text-sm font-semibold text-red-600">
                    {lbError}
                  </p>
                )}
              </form>
            </section>

            {googleAccount.available && (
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
                        : `Menautkan akan memakai email Google yang cocok dengan ${account.email}.`}
                    </p>
                  </div>
                </div>

                {googleLinked ? (
                  <button
                    type="button"
                    onClick={() => setConfirmation('google-unlink')}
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
            )}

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

            <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)] sm:p-7">
              <div className="flex items-start gap-4">
                <span className="icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                  <Trash2Icon className="icon-art h-7 w-7" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-extrabold text-[color:var(--hx-142754)] sm:text-2xl">Hapus Akun</h2>
                  <p className="mt-1 text-sm text-[color:var(--hx-6b7c98)]">
                    Hapus akun Langkah Karier dan seluruh data pribadi secara permanen.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs leading-5 text-red-900">
                <p className="font-bold">Hal yang perlu diketahui sebelum menghapus akun:</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>Yang dihapus: laporan analisis, teks &amp; file CV, CV Builder, tracker lamaran, tugas &amp; streak, progres kelas, dan lowongan tersimpan.</li>
                  <li>Yang tetap disimpan secara anonim: catatan pembayaran dan pemakaian kredit (kewajiban pencatatan transaksi).</li>
                  <li>
                    <strong>Sisa kredit ({creditBalance} Kredit) dan masa aktif Langkah Go hangus</strong> dan tidak dapat dikembalikan.
                  </li>
                </ul>
              </div>

              {isAdmin ? (
                <p className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-semibold text-neutral-600">
                  Akun admin tidak dapat dihapus melalui halaman profil.
                </p>
              ) : (
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-[color:var(--hx-71819b)]">
                    Konfirmasi dilakukan lewat link email ke <strong>{account.email}</strong> (berlaku 30 menit). Berlaku untuk akun password maupun Google.
                  </p>
                  <button
                    type="button"
                    onClick={openDeleteModal}
                    disabled={deleteRequestBusy}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-bold text-white shadow-md shadow-red-200 transition hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2Icon className="h-4 w-4" />
                    Hapus akun
                  </button>
                </div>
              )}

              {deleteRequestMessage && (
                <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2Icon className="h-4 w-4 shrink-0" />
                  <span>{deleteRequestMessage}</span>
                </p>
              )}
              {deleteRequestError && confirmation !== 'delete-account' && (
                <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
                  {deleteRequestError}
                </p>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-6 shadow-[0_12px_35px_rgba(42,80,140,.06)]">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-blue-500 text-2xl font-bold text-white shadow-lg shadow-blue-200">{initial}</span>
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold text-[color:var(--hx-142754)]">{savedFullName}</p>
                <p className="truncate text-sm text-[color:var(--hx-6b7c98)]">{account.email}</p>
              </div>
            </div>

            <div className="mt-6 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheckIcon className="icon-art h-5 w-5" /></span>
                <div><p className="text-sm font-bold text-[color:var(--hx-21345b)]">{account.emailVerified ? 'Email Terverifikasi' : 'Email Belum Terverifikasi'}</p><p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{account.emailVerified ? 'Email akunmu sudah terverifikasi.' : 'Selesaikan verifikasi email akunmu.'}</p></div>
              </div>
            </div>

            <div className="mt-5 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><CrownIcon className="icon-art h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[color:var(--hx-21345b)]">Status {plan.name}</p>
                  <p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{plan.active ? `Aktif${plan.validUntil ? ` sampai ${formatDate(plan.validUntil)}` : ''}` : 'Belum aktif'}</p>
                  <Link href="/dashboard/saldo" className="mt-2 inline-flex text-xs font-bold text-brand-700 hover:text-brand-800">Lihat Paket →</Link>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-[color:var(--hx-e4eaf3)] pt-5">
              <div className="flex gap-3">
                <span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-edf4ff)] text-brand-600"><CalendarDaysIcon className="icon-art h-5 w-5" /></span>
                <div><p className="text-sm font-bold text-[color:var(--hx-21345b)]">Terakhir Diperbarui</p><p className="mt-1 text-xs leading-5 text-[color:var(--hx-71819b)]">{formatDate(updatedAt)}</p></div>
              </div>
            </div>
            </section>

            <section className="rounded-2xl border border-[color:var(--hx-dce6f3)] bg-white p-5 shadow-[0_12px_35px_rgba(42,80,140,.05)]">
              <div className="flex items-center gap-3">
                <span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <InfoIcon className="icon-art h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[color:var(--hx-142754)]">Tips Keamanan Akun</h2>
                  <p className="mt-0.5 text-[10px] text-[color:var(--hx-8290a7)]">Jaga akunmu tetap aman.</p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-[color:var(--hx-edf1f7)]">
                <div className="flex gap-3 py-3 first:pt-0">
                  <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheckIcon className="icon-art h-4 w-4" /></span>
                  <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Gunakan password yang kuat</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Kombinasikan huruf, angka, dan simbol.</p></div>
                </div>
                <div className="flex gap-3 py-3">
                  <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><LockKeyholeIcon className="icon-art h-4 w-4" /></span>
                  <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Jangan bagikan informasi login</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Termasuk password dan kode verifikasi.</p></div>
                </div>
                <div className="flex gap-3 py-3 last:pb-0">
                  <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><SmartphoneIcon className="icon-art h-4 w-4" /></span>
                  <div><p className="text-xs font-bold text-[color:var(--hx-21345b)]">Selalu perbarui email dan data</p><p className="mt-1 text-[10px] leading-4 text-[color:var(--hx-71819b)]">Pastikan email dan perangkatmu tetap aktif.</p></div>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>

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
        details={<><span className="block text-xs font-semibold uppercase tracking-wide text-[color:var(--hx-71819b)]">Email baru</span><span className="mt-1 block break-all font-bold text-[color:var(--hx-21345b)]">{newEmail.trim()}</span><span className="mt-2 block text-xs leading-5">Email lama <strong>{account.email}</strong> tetap aktif sampai konfirmasi berhasil.</span></>}
        onCancel={() => !busy && setConfirmation(null)}
        onConfirm={confirmEmailChange}
      />

      <ConfirmationDialog
        open={confirmation === 'password'}
        variant="security"
        title="Perbarui password akun?"
        description="Setelah password berubah, seluruh sesi akan dikeluarkan untuk menjaga keamanan akunmu."
        confirmLabel="Ya, Perbarui Password"
        busy={busy}
        details={<span className="text-xs leading-5">Kamu perlu masuk kembali memakai password baru setelah proses selesai.</span>}
        onCancel={() => !busy && setConfirmation(null)}
        onConfirm={confirmPasswordChangeRequest}
      />

      <ConfirmationDialog
        open={confirmation === 'google-unlink'}
        variant="security"
        title="Putuskan tautan Google?"
        description="Tautan Google akan dihapus dari akunmu. Kamu tetap bisa masuk memakai email dan password, dan bisa menautkan Google lagi kapan saja."
        confirmLabel="Ya, Putuskan Tautan"
        busy={googleBusy}
        details={<span className="text-xs leading-5">Masuk dengan Google tidak akan berfungsi sampai kamu menautkannya kembali.</span>}
        onCancel={() => !googleBusy && setConfirmation(null)}
        onConfirm={confirmGoogleUnlink}
      />

      <ConfirmationDialog
        open={confirmation === 'delete-account'}
        variant="danger"
        title="Hapus akun secara permanen?"
        description="Kami akan mengirim link konfirmasi ke emailmu untuk menyelesaikan penghapusan akun."
        confirmLabel="Kirim Link Konfirmasi Hapus"
        busy={deleteRequestBusy}
        confirmDisabled={deleteConfirmText.trim() !== 'HAPUS'}
        details={(
          <div className="space-y-3 text-xs leading-5 text-[color:var(--hx-40547b)]">
            <div>
              <p className="font-bold text-[color:var(--hx-142754)]">Yang dihapus:</p>
              <p>Laporan analisis, teks &amp; file CV, CV Builder, tracker lamaran, tugas &amp; streak, progres kelas, dan lowongan tersimpan.</p>
            </div>
            <div>
              <p className="font-bold text-[color:var(--hx-142754)]">Yang tetap disimpan secara anonim:</p>
              <p>Catatan pembayaran dan pemakaian kredit (kewajiban pencatatan transaksi, tanpa nama atau email pribadimu).</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-red-900">
              <p className="font-bold">Sisa kredit dan masa aktif Langkah Go hangus dan tidak dapat dikembalikan.</p>
              <p className="mt-1">
                Sisa kredit: <strong>{creditBalance} Kredit</strong> · Status Langkah Go:{' '}
                <strong>{plan.active ? `Aktif${plan.validUntil ? ` (s.d. ${formatDate(plan.validUntil)})` : ''} — ikut hangus` : 'Belum aktif'}</strong>
              </p>
            </div>
            <label htmlFor="confirm-delete-account-input" className="block pt-1">
              <span className="mb-1.5 block font-bold text-[color:var(--hx-142754)]">
                Ketik <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-red-700">HAPUS</code> untuk mengaktifkan tombol konfirmasi:
              </span>
              <input
                id="confirm-delete-account-input"
                type="text"
                value={deleteConfirmText}
                onChange={(event) => setDeleteConfirmText(event.target.value)}
                placeholder="HAPUS"
                autoComplete="off"
                disabled={deleteRequestBusy}
                className="w-full rounded-xl border border-[color:var(--hx-cfdbeb)] bg-white px-3.5 py-2.5 text-sm font-semibold text-[color:var(--hx-21345b)] outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-100"
              />
            </label>
            {deleteRequestError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700">
                {deleteRequestError}
              </p>
            )}
          </div>
        )}
        onCancel={() => {
          if (!deleteRequestBusy) {
            setConfirmation(null)
            setDeleteConfirmText('')
          }
        }}
        onConfirm={confirmDeleteAccountRequest}
      />
    </>
  )
}
