'use client'

import * as React from 'react'

import { CheckCircle2Icon, UserRoundIcon } from '@/components/ui/illustrated-icons'
import { TrophyIcon } from '@/components/ui/theme-icons'

interface LeaderboardSectionProps {
  initialVisible: boolean
  initialAlias: string | null
  onUpdatedAt: (updatedAt?: string) => void
}

export function LeaderboardSection({
  initialVisible,
  initialAlias,
  onUpdatedAt,
}: LeaderboardSectionProps) {
  const [savedLbVisible, setSavedLbVisible] = React.useState(initialVisible)
  const [leaderboardVisible, setLeaderboardVisible] = React.useState(initialVisible)
  const [savedLbAlias, setSavedLbAlias] = React.useState(initialAlias ?? '')
  const [leaderboardAlias, setLeaderboardAlias] = React.useState(initialAlias ?? '')
  const [lbBusy, setLbBusy] = React.useState(false)
  const [lbMessage, setLbMessage] = React.useState<string | null>(null)
  const [lbError, setLbError] = React.useState<string | null>(null)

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
      onUpdatedAt(result.updatedAt)
      setLbMessage(result.message ?? 'Pengaturan peringkat simulasi berhasil diperbarui.')
    } catch {
      setLbError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setLbBusy(false)
    }
  }

  return (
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
  )
}
