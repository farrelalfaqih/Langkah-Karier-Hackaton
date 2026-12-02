'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'

type ConfirmDeleteAccountFormProps = {
  token: string
}

export default function ConfirmDeleteAccountForm({
  token,
}: ConfirmDeleteAccountFormProps) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!token) {
      setError('Link konfirmasi hapus akun tidak valid atau tidak lengkap.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/account/delete-confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      })

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
      }

      if (!response.ok || !data.ok) {
        setError(data.error ?? 'Penghapusan akun gagal diproses.')
        return
      }

      window.location.assign('/?akun=dihapus')
    } catch {
      setError('Terjadi kesalahan saat menghubungi server. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto grid min-h-[70vh] max-w-5xl items-center gap-8 px-6 py-12 md:grid-cols-2">
      <aside className="hidden text-center md:block">
        <Image
          src="/images/illustrations/career-security-soft.webp"
          alt=""
          width={960}
          height={640}
          unoptimized
          className="mx-auto w-full max-w-sm object-contain"
        />
        <p className="mt-5 text-sm text-[color:var(--hx-607ca7)]">
          Penghapusan akun bersifat permanen dan tidak dapat dibatalkan.
        </p>
      </aside>

      <div className="career-panel w-full p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-[color:var(--hx-091b4a)]">
            Konfirmasi Hapus Akun
          </h1>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            Pastikan kamu benar-benar ingin menghapus akun Langkah Karier ini secara permanen.
          </p>
        </div>

        <div className="mb-5 space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-5 text-red-950">
          <p className="font-bold">Setelah tombol di bawah ditekan:</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Seluruh data pribadi dihapus permanen: laporan analisis, teks &amp; file CV, CV Builder, tracker lamaran, tugas &amp; streak, progres kelas, dan lowongan tersimpan.</li>
            <li>Catatan pembayaran dan pemakaian kredit tetap disimpan secara anonim (tanpa nama atau email) sesuai kewajiban pencatatan transaksi.</li>
            <li>
              <strong>Sisa kredit dan masa aktif Langkah Go hangus</strong> dan tidak dapat dikembalikan.
            </li>
          </ul>
        </div>

        {!token && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            Link konfirmasi hapus akun tidak ditemukan atau tidak lengkap.{' '}
            <Link href="/dashboard/profil" className="font-semibold underline">
              Ajukan ulang dari halaman Profil
            </Link>
            .
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <p>{error}</p>
            <p className="mt-2 text-xs">
              Bila link sudah kedaluwarsa atau pernah dipakai,{' '}
              <Link href="/dashboard/profil" className="font-semibold underline">
                buka halaman Profil untuk meminta link baru
              </Link>
              .
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <button
            type="submit"
            disabled={loading || !token}
            className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Menghapus akun...' : 'Hapus akun saya sekarang'}
          </button>

          <Link
            href="/dashboard/profil"
            className="block w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-center text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50"
          >
            Batalkan, kembali ke Profil
          </Link>
        </form>
      </div>
    </section>
  )
}
