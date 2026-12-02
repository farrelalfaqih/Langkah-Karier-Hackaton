'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { EyeIcon, EyeOffIcon, ArrowRightIcon, LoaderCircleIcon } from 'lucide-react'
import { LockKeyholeIcon, MailCheckIcon, MailIcon, RefreshCwIcon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import { Button } from '@/components/ui/button'
import { safeAuthNext } from '../utils/auth-navigation'
import { TurnstileWidget } from './TurnstileWidget'

interface AuthFormProps {
  mode: 'login' | 'register'
  nextPath?: string
  turnstileRequired?: boolean
  turnstileSiteKey?: string | null
  googleEnabled?: boolean
}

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

export function AuthForm({
  mode,
  nextPath,
  turnstileRequired = false,
  turnstileSiteKey = null,
  googleEnabled = false,
}: AuthFormProps) {
  const router = useRouter()
  const destination = safeAuthNext(nextPath)

  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [resending, setResending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [verificationEmail, setVerificationEmail] = React.useState<string | null>(null)
  const [registrationComplete, setRegistrationComplete] = React.useState(false)
  const [verificationEmailSent, setVerificationEmailSent] = React.useState(true)
  const [turnstileToken, setTurnstileToken] = React.useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0)
  const submittingRef = React.useRef(false)
  const resendingRef = React.useRef(false)

  const resendVerification = async () => {
    if (resendingRef.current) return
    const targetEmail = verificationEmail ?? email.trim().toLowerCase()

    if (!targetEmail) {
      setError('Masukkan email terlebih dahulu.')
      return
    }

    resendingRef.current = true
    setResending(true)
    setError(null)
    setNotice(null)

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: targetEmail }),
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          data && typeof data.error === 'string'
            ? data.error
            : 'Email verifikasi belum berhasil dikirim.',
        )
      }

      setVerificationEmailSent(true)
      setNotice(
        data && typeof data.message === 'string'
          ? data.message
          : 'Jika email belum diverifikasi, tautan baru akan dikirim. Jika sudah terverifikasi, silakan masuk.',
      )
    } catch (err) {
      setVerificationEmailSent(false)
      setError(
        err instanceof Error
          ? err.message
          : 'Email verifikasi belum berhasil dikirim.',
      )
    } finally {
      resendingRef.current = false
      setResending(false)
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submittingRef.current) return
    setError(null)
    setNotice(null)
    setVerificationEmail(null)

    if (!email.trim()) {
      setError('Email wajib diisi.')
      return
    }

    if (password.length < 8) {
      setError('Password minimal 8 karakter.')
      return
    }

    if (
      mode === 'register' &&
      name.trim().length < 2
    ) {
      setError('Nama minimal 2 karakter.')
      return
    }

    if (turnstileRequired && !turnstileToken) {
      setError('Selesaikan verifikasi keamanan terlebih dahulu.')
      return
    }

    submittingRef.current = true
    setLoading(true)
    let receivedResponse = false

    try {
      const response = await fetch(
        mode === 'login'
          ? '/api/auth/login'
          : '/api/auth/register',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(
            mode === 'login'
              ? {
                  email: email.trim(),
                  password,
                  turnstileToken,
                }
              : {
                  name: name.trim(),
                  email: email.trim(),
                  password,
                  turnstileToken,
                },
          ),
        },
      )

      const data = await response.json()
      receivedResponse = true

      if (!response.ok && turnstileRequired) {
        setTurnstileToken(null)
        setTurnstileResetKey((value) => value + 1)
      }

      if (
        !response.ok &&
        mode === 'login' &&
        data.code === 'EMAIL_NOT_VERIFIED'
      ) {
        setVerificationEmail(
          typeof data.email === 'string'
            ? data.email
            : email.trim().toLowerCase(),
        )
        setError(
          typeof data.error === 'string'
            ? data.error
            : 'Email belum diverifikasi.',
        )
        setPassword('')
        return
      }

      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string'
            ? data.error
            : 'Autentikasi gagal. Coba lagi.',
        )
      }

      if (mode === 'login') {
        router.replace(destination)
        router.refresh()
        return
      }

      setVerificationEmail(
        typeof data.email === 'string'
          ? data.email
          : email.trim().toLowerCase(),
      )
      setVerificationEmailSent(data.emailSent !== false)
      setRegistrationComplete(true)
      setNotice(
        data.message ??
          'Akun berhasil dibuat. Silakan verifikasi email sebelum masuk.',
      )

      setPassword('')
    } catch (err) {
      if (turnstileRequired && !receivedResponse) {
        setTurnstileToken(null)
        setTurnstileResetKey((value) => value + 1)
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Autentikasi gagal. Coba lagi.',
      )
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  if (mode === 'register' && registrationComplete) {
    return (
      <div className="space-y-5" aria-live="polite">
        <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 text-center">
          <div className="icon-tile mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm">
            <MailCheckIcon className="icon-art h-6 w-6" />
          </div>

          <h3 className="mt-4 text-lg font-bold text-[color:var(--hx-16325b)]">
            Verifikasi email kamu
          </h3>

          <p className="mt-2 text-sm leading-6 text-neutral-600">
            {verificationEmailSent ? 'Tautan verifikasi telah dikirim ke ' : 'Akun sudah dibuat, tetapi email verifikasi belum berhasil dikirim ke '}
            <strong className="font-semibold text-neutral-900">
              {verificationEmail}
            </strong>
            . Klik tautan tersebut sebelum masuk ke Langkah Karier.
          </p>

          <p className="mt-2 text-xs leading-5 text-neutral-500">
            Jika email belum terlihat, periksa folder Spam, Junk, atau Promosi.
          </p>
        </div>

        {notice && (
          <div
            className={`rounded-lg border px-3 py-2.5 text-sm leading-6 ${
              verificationEmailSent
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {notice}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={resendVerification}
          disabled={resending}
        >
          <RefreshCwIcon className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
          {resending ? 'Mengirim...' : 'Kirim Ulang Email Verifikasi'}
        </Button>

        <Link
          href={`/login?next=${encodeURIComponent(destination)}`}
          className="block text-center text-sm font-semibold text-brand-700 hover:text-brand-800"
        >
          Kembali ke halaman masuk
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="auth-form" aria-busy={loading}>
      {mode === 'register' && (
        <div>
          <label
            htmlFor="name"
            className="auth-field-label"
          >
            Nama lengkap
          </label>

          <div className="relative">
            <UserRoundIcon className="auth-field-icon" aria-hidden="true" />

            <input
              id="name"
              name="name"
              required
              minLength={2}
              disabled={loading}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama kamu"
              className="auth-field-input"
            />
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="auth-field-label"
        >
          Email
        </label>

        <div className="relative">
          <MailIcon className="auth-field-icon" aria-hidden="true" />

          <input
            id="email"
            name="email"
            required
            disabled={loading}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="auth-field-input"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className="auth-field-label"
        >
          Password
        </label>

        <div className="relative">
          <LockKeyholeIcon className="auth-field-icon" aria-hidden="true" />

          <input
            id="password"
            name="password"
            required
            minLength={8}
            disabled={loading}
            type={showPassword ? 'text' : 'password'}
            autoComplete={
              mode === 'login'
                ? 'current-password'
                : 'new-password'
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            className="auth-field-input pr-12"
          />

          <button
            type="button"
            onClick={() =>
              setShowPassword((value) => !value)
            }
            className="auth-password-toggle"
            disabled={loading}
            aria-pressed={showPassword}
            aria-label={
              showPassword
                ? 'Sembunyikan password'
                : 'Tampilkan password'
            }
          >
            {showPassword ? (
              <EyeOffIcon className="h-4 w-4" />
            ) : (
              <EyeIcon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          {error}

          {verificationEmail && mode === 'login' && (
            <div className="mt-2 border-t border-red-200 pt-2">
              <p className="mb-2 text-xs leading-5">
                Periksa kotak masuk, Spam, Junk, atau Promosi. Jika tautannya
                belum ada, kirim ulang email verifikasi.
              </p>

              <button
                type="button"
                onClick={resendVerification}
                disabled={resending}
                className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2 disabled:opacity-60"
              >
                <RefreshCwIcon className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Mengirim...' : 'Kirim ulang email verifikasi'}
              </button>
            </div>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm leading-6 text-emerald-800">
          {notice}
        </div>
      )}

      {turnstileRequired && turnstileSiteKey && (
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          action={mode}
          resetKey={turnstileResetKey}
          onTokenChange={setTurnstileToken}
        />
      )}

      {turnstileRequired && !turnstileSiteKey && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          Verifikasi keamanan belum tersedia. Hubungi administrator.
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        className="auth-submit w-full"
        disabled={loading || (turnstileRequired && (!turnstileSiteKey || !turnstileToken))}
      >
        {loading && <LoaderCircleIcon size={17} className="animate-spin" aria-hidden="true" />}
        {loading
          ? 'Memproses...'
          : mode === 'login'
            ? 'Masuk'
            : 'Buat Akun'}
        {!loading && mode === 'login' && <ArrowRightIcon size={18} aria-hidden="true" />}
      </Button>

      {googleEnabled && (
        <>
          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-neutral-200" />
            <span className="text-xs font-medium text-neutral-500">atau</span>
            <span className="h-px flex-1 bg-neutral-200" />
          </div>

          <a
            href={`/api/auth/google/start?next=${encodeURIComponent(destination)}`}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-neutral-300 bg-white px-6 py-3 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-60"
          >
            <GoogleIcon />
            {mode === 'login'
              ? 'Masuk dengan Google'
              : 'Daftar dengan Google'}
          </a>
        </>
      )}

      <p className="auth-account-switch">
        {mode === 'login'
          ? 'Belum punya akun?'
          : 'Sudah punya akun?'}{' '}

        <Link
          href={`${mode === 'login' ? '/register' : '/login'}?next=${encodeURIComponent(destination)}`}
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          {mode === 'login' ? 'Daftar' : 'Masuk'}
        </Link>
      </p>
    </form>
  )
}
