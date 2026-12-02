'use client'
import Image from 'next/image'
import Link from 'next/link'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'

type ResetPasswordFormProps = {
  token: string
}

export default function ResetPasswordForm({
  token,
}: ResetPasswordFormProps) {
  const router = useRouter()

  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Retry does not help an expired/invalid token; guide the user to request
  // a fresh link instead of leaving them on a dead end.
  const isTokenError =
    error.includes('tidak valid') || error.includes('kedaluwarsa')

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMessage('')
    setError('')

    if (!token) {
      setError('Link reset password tidak valid.')
      return
    }

    if (password.length < 8) {
      setError('Password minimal 8 karakter.')
      return
    }

    if (password !== passwordConfirmation) {
      setError('Konfirmasi password tidak sama.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          password,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error ?? 'Gagal mengubah password.')
        return
      }

      setMessage(
        data.message ??
          'Password berhasil diubah. Silakan login kembali.',
      )

      setPassword('')
      setPasswordConfirmation('')

      setTimeout(() => {
        router.replace('/login')
      }, 1500)
    } catch {
      setError('Terjadi kesalahan saat menghubungi server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto grid min-h-[70vh] max-w-5xl items-center gap-8 px-6 py-12 md:grid-cols-2">
      <aside className="hidden text-center md:block"><Image src="/images/illustrations/career-security-soft.webp" alt="" width={960} height={640} unoptimized className="mx-auto w-full max-w-sm object-contain" /><p className="mt-5 text-sm text-[color:var(--hx-607ca7)]">Gunakan password yang unik untuk melindungi akunmu.</p></aside>
      <div className="career-panel w-full p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-[color:var(--hx-091b4a)]">
            Buat Password Baru
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Masukkan password baru untuk akun Langkah Karier kamu.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}

            {isTokenError && (
              <p className="mt-2">
                Link reset hanya berlaku 1 jam.{' '}
                <Link
                  href="/auth/forgot-password"
                  className="font-semibold underline"
                >
                  Minta link reset baru
                </Link>
              </p>
            )}
          </div>
        )}

        {message && (
          <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-neutral-700"
            >
              Password baru
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              disabled={loading}
              required
              minLength={8}
              className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
              placeholder="Minimal 8 karakter"
            />
          </div>

          <div>
            <label
              htmlFor="passwordConfirmation"
              className="mb-2 block text-sm font-medium text-neutral-700"
            >
              Konfirmasi password
            </label>

            <input
              id="passwordConfirmation"
              name="passwordConfirmation"
              type="password"
              autoComplete="new-password"
              value={passwordConfirmation}
              onChange={(event) =>
                setPasswordConfirmation(event.target.value)
              }
              disabled={loading}
              required
              minLength={8}
              className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
              placeholder="Ulangi password baru"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token}
            className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Menyimpan...' : 'Simpan Password'}
          </button>
        </form>
      </div>
    </section>
  )
}
