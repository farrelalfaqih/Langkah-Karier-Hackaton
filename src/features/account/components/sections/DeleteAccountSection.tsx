'use client'

import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { CheckCircle2Icon, Trash2Icon } from '@/components/ui/illustrated-icons'
import { formatDate } from './shared'

interface DeleteAccountSectionProps {
  email: string
  creditBalance: number
  plan: {
    active: boolean
    validUntil: string | null
  }
  isAdmin: boolean
}

export function DeleteAccountSection({
  email,
  creditBalance,
  plan,
  isAdmin,
}: DeleteAccountSectionProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = React.useState('')
  const [deleteRequestBusy, setDeleteRequestBusy] = React.useState(false)
  const [deleteRequestMessage, setDeleteRequestMessage] = React.useState<string | null>(null)
  const [deleteRequestError, setDeleteRequestError] = React.useState<string | null>(null)

  function openDeleteModal() {
    setDeleteConfirmText('')
    setDeleteRequestError(null)
    setDeleteRequestMessage(null)
    setConfirmOpen(true)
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

      setConfirmOpen(false)
      setDeleteConfirmText('')
      setDeleteRequestMessage(
        `Link konfirmasi hapus akun telah dikirim ke ${email} dan berlaku selama 30 menit. Buka link tersebut untuk menyelesaikan penghapusan akun.`,
      )
    } catch {
      setDeleteRequestError('Tidak dapat terhubung ke layanan. Coba lagi.')
    } finally {
      setDeleteRequestBusy(false)
    }
  }

  return (
    <>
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
              Konfirmasi dilakukan lewat link email ke <strong>{email}</strong> (berlaku 30 menit). Berlaku untuk akun password maupun Google.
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
        {deleteRequestError && !confirmOpen && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
            {deleteRequestError}
          </p>
        )}
      </section>

      <ConfirmationDialog
        open={confirmOpen}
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
            setConfirmOpen(false)
            setDeleteConfirmText('')
          }
        }}
        onConfirm={confirmDeleteAccountRequest}
      />
    </>
  )
}
