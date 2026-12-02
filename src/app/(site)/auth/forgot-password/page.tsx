'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setMessage('')
    setError('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail) {
      setError('Email wajib diisi.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: normalizedEmail,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(
          data.error ?? 'Terjadi kesalahan saat memproses permintaan.',
        )
        return
      }

      setMessage(
        data.message ??
          'Jika email terdaftar, instruksi reset password akan dikirim.',
      )

      setEmail('')
    } catch {
      setError('Terjadi kesalahan saat menghubungi server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto grid min-h-[70vh] max-w-5xl items-center gap-8 px-6 py-12 md:grid-cols-2">
      <aside className="hidden text-center md:block"><Image src="/images/illustrations/career-security-soft.webp" alt="" width={960} height={640} unoptimized className="mx-auto w-full max-w-sm object-contain" /><p className="mt-5 text-sm text-[color:var(--hx-607ca7)]">Kembali melanjutkan perjalanan kariermu dengan akses akun yang aman.</p></aside>
      <div className="career-panel w-full p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-[color:var(--hx-091b4a)]">
            Lupa Password
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Masukkan email akun kamu. Jika terdaftar, kami akan
            mengirimkan link untuk membuat password baru.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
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
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-neutral-700"
            >
              Email
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
              required
              className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
              placeholder="nama@email.com"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Mengirim...' : 'Kirim Link Reset'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-neutral-500">
          <Link
            href="/login"
            className="font-medium text-brand-600 hover:text-brand-700"
          >
            Kembali ke halaman login
          </Link>
        </div>
      </div>
    </section>
  )
}
