'use client'

import * as React from 'react'
import { CopyIcon, LoaderCircleIcon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { TicketPercentIcon } from '@/components/ui/theme-icons'
import { useRouter } from 'next/navigation'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { DEFAULT_GO_PLAN_CODE, GO_PLANS, getDefaultGoPlan, getGoPlan, type GoPlanCode } from '@/features/wallet/lib/go-plans'

type Voucher = { id: string; name: string; codeHint: string; rewardType: string; creditQuantity: number; subscriptionDays: number | null; maxRedemptions: number; redemptionCount: number; status: string; startsAt: string | Date; expiresAt: string | Date | null }

export function VoucherAdminPanel({ initialVouchers }: { initialVouchers: Voucher[] }) {
  const defaultGoPlan = getDefaultGoPlan()
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [newCode, setNewCode] = React.useState<string | null>(null)
  const [rewardType, setRewardType] = React.useState<'credit' | 'langkah_go'>('credit')
  const [goPlanCode, setGoPlanCode] = React.useState<GoPlanCode>(DEFAULT_GO_PLAN_CODE)
  const [pendingDelete, setPendingDelete] = React.useState<Voucher | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const submittingRef = React.useRef(false)

  const selectedPlan = getGoPlan(goPlanCode) ?? defaultGoPlan

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    const formElement = event.currentTarget
    setLoading(true); setError(null); setNewCode(null)
    const form = new FormData(formElement)
    const code = String(form.get('code') || '').trim()
    const expires = String(form.get('expiresAt') || '')
    try {
      if (code && code.toUpperCase().replace(/[^A-Z0-9]/g, '').length < 6) {
        throw new Error('Kode voucher minimal 6 huruf atau angka. Kosongkan kolom untuk membuat kode otomatis.')
      }
      const response = await fetch('/api/admin/vouchers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        name: form.get('name'), code: code || undefined, rewardType,
        goPlanCode: rewardType === 'langkah_go' ? goPlanCode : undefined,
        creditQuantity: rewardType === 'credit' ? Number(form.get('creditQuantity')) : undefined, maxRedemptions: Number(form.get('maxRedemptions')),
        expiresAt: expires ? new Date(`${expires}T23:59:59+07:00`).toISOString() : null, internalNotes: form.get('internalNotes'),
      }) })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Voucher gagal dibuat.')
      setNewCode(body.code); formElement.reset(); setRewardType('credit'); setGoPlanCode(DEFAULT_GO_PLAN_CODE); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Voucher gagal dibuat.') }
    finally { submittingRef.current = false; setLoading(false) }
  }

  async function changeStatus(id: string, status: 'active' | 'paused' | 'revoked') {
    const response = await fetch(`/api/admin/vouchers/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
    if (response.ok) router.refresh()
  }

  async function deleteVoucher() {
    if (!pendingDelete) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/vouchers/${pendingDelete.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Voucher gagal dihapus.')
      setPendingDelete(null)
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Voucher gagal dihapus.')
    } finally {
      setDeleting(false)
    }
  }

  return <>
    <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
    <form onSubmit={create} className="h-fit rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5">
      <div className="flex items-center gap-3"><TicketPercentIcon className="h-6 w-6 text-brand-600" /><h2 className="text-lg font-bold text-[color:var(--hx-091b4a)]">Buat voucher</h2></div>
      <label className="mt-5 block text-sm font-semibold">Nama kampanye<input name="name" required minLength={3} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" placeholder="Promo Launching" /></label>
      <label className="mt-4 block text-sm font-semibold">Kode khusus <span className="font-normal text-[color:var(--hx-607ca7)]">(opsional)</span><input name="code" className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 uppercase" placeholder="Kosongkan untuk kode otomatis" /><span className="mt-1 block text-xs font-normal text-[color:var(--hx-607ca7)]">Jika diisi, gunakan minimal 6 huruf atau angka.</span></label>
      <fieldset className="mt-4"><legend className="text-sm font-semibold">Jenis hadiah</legend><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => setRewardType('credit')} className={`rounded-xl border px-3 py-3 text-left text-sm ${rewardType === 'credit' ? 'border-brand-500 bg-[color:var(--hx-eef4ff)] text-brand-700' : 'border-[color:var(--hx-dce7f6)] text-[color:var(--hx-536785)]'}`}><span className="block font-bold">Kredit</span><span className="mt-1 block text-xs">Jumlah dapat diatur</span></button><button type="button" onClick={() => setRewardType('langkah_go')} className={`rounded-xl border px-3 py-3 text-left text-sm ${rewardType === 'langkah_go' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-[color:var(--hx-dce7f6)] text-[color:var(--hx-536785)]'}`}><span className="block font-bold">Langkah Go</span><span className="mt-1 block text-xs">{selectedPlan.days} hari{selectedPlan.bonusCredits > 0 ? ` + ${selectedPlan.bonusCredits} Kredit` : ''}</span></button></div></fieldset>
      {rewardType === 'credit' ? (
        <label className="mt-4 block text-sm font-semibold">Kredit per voucher<input name="creditQuantity" type="number" min="1" defaultValue="1" required className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3 py-3" /></label>
      ) : (
        <div className="mt-4 space-y-3">
          <fieldset>
            <legend className="text-xs font-semibold text-[color:var(--hx-40516f)]">Paket Langkah Go</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {GO_PLANS.map((plan) => (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => setGoPlanCode(plan.code)}
                  className={`rounded-xl border px-2.5 py-2 text-center text-xs transition-colors ${
                    goPlanCode === plan.code
                      ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-800 shadow-sm'
                      : 'border-[color:var(--hx-dce7f6)] bg-white text-[color:var(--hx-536785)] hover:border-[color:var(--hx-b8cde8)]'
                  }`}
                >
                  <span className="block">{plan.days} Hari</span>
                  <span className="mt-0.5 block text-[10px] text-emerald-600 font-semibold">+{plan.bonusCredits} Kredit</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <p className="font-bold">Benefit {selectedPlan.name}</p>
            <p className="mt-1 text-xs leading-5">
              AI Builder {selectedPlan.days} hari ({selectedPlan.maxGenerations} proses normal) dengan satu periode fair-use baru{selectedPlan.bonusCredits > 0 ? ` dan ${selectedPlan.bonusCredits} Kredit` : ''}. Jika paket masih aktif, periode baru dijadwalkan setelah paket berakhir.
            </p>
          </div>
        </div>
      )}
      <label className="mt-4 block text-sm font-semibold">Kuota penukaran<input name="maxRedemptions" type="number" min="1" defaultValue="100" required className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3 py-3" /></label>
      <label className="mt-4 block text-sm font-semibold">Berlaku sampai<input name="expiresAt" type="date" className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" /></label>
      <label className="mt-4 block text-sm font-semibold">Catatan internal<textarea name="internalNotes" rows={2} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" /></label>
      {newCode && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3"><p className="text-xs text-emerald-700">Salin sekarang. Demi keamanan, kode lengkap hanya ditampilkan sekali.</p><button type="button" onClick={() => navigator.clipboard.writeText(newCode)} className="mt-2 flex items-center gap-2 font-bold text-emerald-900"><CopyIcon className="h-4 w-4" />{newCode}</button></div>}
      {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={loading} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white">{loading && <LoaderCircleIcon className="h-4 w-4 animate-spin" />}Buat voucher</button>
    </form>
    <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5"><h2 className="text-lg font-bold text-[color:var(--hx-091b4a)]">Daftar voucher</h2><div className="mt-4 space-y-3">{initialVouchers.length === 0 ? <p className="py-10 text-center text-sm text-[color:var(--hx-607ca7)]">Belum ada voucher.</p> : initialVouchers.map((voucher) => <article key={voucher.id} className="rounded-xl border border-[color:var(--hx-e3eaf4)] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-[color:var(--hx-091b4a)]">{voucher.name}</p><p className="mt-1 font-mono text-sm text-[color:var(--hx-536785)]">{voucher.codeHint}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${voucher.rewardType === 'langkah_go' ? 'bg-emerald-50 text-emerald-700' : 'bg-[color:var(--hx-eef4ff)] text-brand-700'}`}>{voucher.rewardType === 'langkah_go' ? `${voucher.subscriptionDays ?? defaultGoPlan.days} hari Langkah Go + ${voucher.creditQuantity} Kredit` : `${voucher.creditQuantity} Kredit`}</span></div><div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[color:var(--hx-607ca7)]"><span>{voucher.redemptionCount}/{voucher.maxRedemptions} dipakai · {voucher.status}</span><div className="flex gap-2">{voucher.status === 'active' && <button onClick={() => changeStatus(voucher.id, 'paused')} className="font-semibold text-amber-700">Jeda</button>}{voucher.status === 'paused' && <button onClick={() => changeStatus(voucher.id, 'active')} className="font-semibold text-emerald-700">Aktifkan</button>}{voucher.status !== 'revoked' && <button onClick={() => changeStatus(voucher.id, 'revoked')} className="font-semibold text-red-700">Cabut</button>}{voucher.redemptionCount === 0 && <button onClick={() => setPendingDelete(voucher)} disabled={deleting} className="font-semibold text-red-700 disabled:opacity-50">Hapus</button>}</div></div></article>)}</div></section>
    </div>

    <ConfirmationDialog
      open={pendingDelete !== null}
      variant="danger"
      title="Hapus voucher ini?"
      description="Voucher yang belum pernah digunakan akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
      confirmLabel="Ya, Hapus Voucher"
      cancelLabel="Batal"
      busy={deleting}
      details={pendingDelete ? <div><p className="font-bold text-[color:var(--hx-263756)]">{pendingDelete.name}</p><p className="mt-1 font-mono text-xs text-[color:var(--hx-607ca7)]">{pendingDelete.codeHint}</p></div> : null}
      onCancel={() => { if (!deleting) setPendingDelete(null) }}
      onConfirm={deleteVoucher}
    />
  </>
}
