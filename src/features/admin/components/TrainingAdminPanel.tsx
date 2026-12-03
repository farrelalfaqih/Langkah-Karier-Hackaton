'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  Eye,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Save,
  Trash2,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { GraduationCap } from '@/components/ui/theme-icons'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { slugifyTrainingTitle, trainingCategoryLabels, trainingModeLabels } from '@/features/training/admin'

export type AdminTrainingProgram = {
  id: string
  slug: string
  title: string
  providerName: string
  category: keyof typeof trainingCategoryLabels
  deliveryMode: keyof typeof trainingModeLabels
  city: string | null
  locationText: string | null
  level: 'all' | 'beginner' | 'intermediate' | 'advanced'
  durationText: string
  feeType: 'free' | 'paid'
  priceAmount: number | null
  certificateAvailable: boolean
  topics: string[]
  description: string
  registrationUrl: string
  startAt: string | null
  registrationDeadline: string
  status: 'draft' | 'published'
  imageAlt: string | null
  hasImage: boolean
}

type FormState = Omit<AdminTrainingProgram, 'id' | 'topics' | 'startAt' | 'registrationDeadline' | 'hasImage' | 'imageAlt' | 'city' | 'locationText' | 'priceAmount'> & {
  city: string
  locationText: string
  priceAmount: string
  topics: string
  startOn: string
  registrationDeadlineOn: string
  imageAlt: string
}

function futureDate(days: number) {
  const value = new Date(); value.setDate(value.getDate() + days); return value.toISOString().slice(0, 10)
}

function emptyForm(): FormState {
  return {
    slug: '', title: '', providerName: '', category: 'technology', deliveryMode: 'online', city: '', locationText: '',
    level: 'all', durationText: '', feeType: 'free', priceAmount: '', certificateAvailable: false, topics: '',
    description: '', registrationUrl: '', startOn: '', registrationDeadlineOn: futureDate(30), status: 'draft', imageAlt: '',
  }
}

const field = 'mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 text-sm outline-none focus:border-brand-500'

export function TrainingAdminPanel({ initialPrograms }: { initialPrograms: AdminTrainingProgram[] }) {
  const router = useRouter()
  const formRef = React.useRef<HTMLFormElement>(null)
  const [editing, setEditing] = React.useState<AdminTrainingProgram | null>(null)
  const [values, setValues] = React.useState<FormState>(() => emptyForm())
  const [preview, setPreview] = React.useState<string | null>(null)
  const [removeImage, setRemoveImage] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [pendingDelete, setPendingDelete] = React.useState<AdminTrainingProgram | null>(null)
  const [message, setMessage] = React.useState<{ type: 'error' | 'success'; text: string } | null>(null)

  React.useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) { setValues((current) => ({ ...current, [key]: value })) }
  function reset() {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setEditing(null); setValues(emptyForm()); setPreview(null); setRemoveImage(false); formRef.current?.reset()
  }
  function edit(program: AdminTrainingProgram) {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setEditing(program)
    setValues({
      slug: program.slug, title: program.title, providerName: program.providerName, category: program.category,
      deliveryMode: program.deliveryMode, city: program.city ?? '', locationText: program.locationText ?? '', level: program.level,
      durationText: program.durationText, feeType: program.feeType, priceAmount: program.priceAmount?.toString() ?? '',
      certificateAvailable: program.certificateAvailable, topics: program.topics.join(', '), description: program.description,
      registrationUrl: program.registrationUrl, startOn: program.startAt?.slice(0, 10) ?? '',
      registrationDeadlineOn: program.registrationDeadline.slice(0, 10), status: program.status, imageAlt: program.imageAlt ?? '',
    })
    setPreview(program.hasImage ? `/api/training/images/${program.id}` : null); setRemoveImage(false); setMessage(null)
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  function selectImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(file)); setRemoveImage(false)
  }
  function clearImage() {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    const input = formRef.current?.querySelector<HTMLInputElement>('input[name="image"]'); if (input) input.value = ''
    setPreview(null); setRemoveImage(true)
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (loading) return
    setLoading(true); setMessage(null)
    const data = new FormData(event.currentTarget)
    for (const [key, value] of Object.entries(values)) data.set(key, String(value))
    data.set('removeImage', String(removeImage))
    try {
      const response = await fetch(editing ? `/api/admin/training/${editing.id}` : '/api/admin/training', { method: editing ? 'PATCH' : 'POST', body: data })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error ?? 'Program gagal disimpan.')
      reset(); setMessage({ type: 'success', text: 'Program berhasil disimpan.' }); router.refresh()
    } catch (error) { setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Program gagal disimpan.' }) }
    finally { setLoading(false) }
  }
  async function remove() {
    if (!pendingDelete) return
    setDeleting(true); setMessage(null)
    try {
      const response = await fetch(`/api/admin/training/${pendingDelete.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error ?? 'Program gagal dihapus.')
      if (editing?.id === pendingDelete.id) reset()
      setPendingDelete(null); setMessage({ type: 'success', text: 'Program berhasil dihapus.' }); router.refresh()
    } catch (error) { setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Program gagal dihapus.' }) }
    finally { setDeleting(false) }
  }

  return <>
    {message && <div role={message.type === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${message.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{message.text}</div>}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
      <form ref={formRef} onSubmit={submit} className="scroll-mt-24 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><GraduationCap className="h-5 w-5" /></span><div><h2 className="font-bold text-[color:var(--hx-091b4a)]">{editing ? 'Edit program' : 'Tambah program'}</h2><p className="text-xs text-[color:var(--hx-607ca7)]">Diisi manual dan dapat disimpan sebagai draft.</p></div></div>{editing && <button type="button" onClick={reset} className="rounded-lg border px-3 py-2 text-xs font-bold">Program baru</button>}</div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Judul program<input required minLength={3} maxLength={200} value={values.title} onChange={(event) => { const title = event.target.value; setValues((current) => ({ ...current, title, slug: editing ? current.slug : slugifyTrainingTitle(title) })) }} className={field} placeholder="Bootcamp Data Analyst 2026" /></label>
          <label className="text-sm font-semibold">Penyelenggara<input required value={values.providerName} onChange={(event) => update('providerName', event.target.value)} className={field} placeholder="Nama lembaga atau perusahaan" /></label>
          <label className="text-sm font-semibold">Slug URL<input required value={values.slug} onChange={(event) => update('slug', slugifyTrainingTitle(event.target.value))} className={field} placeholder="bootcamp-data-analyst-2026" /></label>
          <label className="text-sm font-semibold">Kategori<select value={values.category} onChange={(event) => update('category', event.target.value as FormState['category'])} className={field}>{Object.entries(trainingCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="text-sm font-semibold">Metode pelatihan<select value={values.deliveryMode} onChange={(event) => update('deliveryMode', event.target.value as FormState['deliveryMode'])} className={field}>{Object.entries(trainingModeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="text-sm font-semibold">Level<select value={values.level} onChange={(event) => update('level', event.target.value as FormState['level'])} className={field}><option value="all">Semua level</option><option value="beginner">Pemula</option><option value="intermediate">Menengah</option><option value="advanced">Lanjutan</option></select></label>
          {values.deliveryMode !== 'online' && <><label className="text-sm font-semibold">Lokasi<input required value={values.locationText} onChange={(event) => update('locationText', event.target.value)} className={field} placeholder="Gedung ABC, Jakarta Selatan" /></label><label className="text-sm font-semibold">Kota <span className="font-normal text-[color:var(--hx-7184a1)]">(opsional)</span><input value={values.city} onChange={(event) => update('city', event.target.value)} className={field} placeholder="Jakarta" /></label></>}
          {values.deliveryMode === 'online' && <p className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-[color:var(--hx-405c87)]">Program online tidak memerlukan alamat fisik.</p>}
          <label className="text-sm font-semibold">Durasi<input required value={values.durationText} onChange={(event) => update('durationText', event.target.value)} className={field} placeholder="8 minggu · 3 sesi per minggu" /></label>
          <label className="text-sm font-semibold">Biaya<select value={values.feeType} onChange={(event) => update('feeType', event.target.value as FormState['feeType'])} className={field}><option value="free">Gratis</option><option value="paid">Berbayar</option></select></label>
          {values.feeType === 'paid' && <label className="text-sm font-semibold">Harga (Rupiah)<input type="number" min={1} max={100000000} required value={values.priceAmount} onChange={(event) => update('priceAmount', event.target.value)} className={field} placeholder="500000" /></label>}
          <label className="text-sm font-semibold">Tanggal mulai <span className="font-normal text-[color:var(--hx-7184a1)]">(opsional)</span><input type="date" value={values.startOn} min={values.registrationDeadlineOn || undefined} onChange={(event) => update('startOn', event.target.value)} className={field} /></label>
          <label className="text-sm font-semibold">Batas pendaftaran<input type="date" required value={values.registrationDeadlineOn} max={values.startOn || undefined} onChange={(event) => update('registrationDeadlineOn', event.target.value)} className={field} /></label>
          <label className="sm:col-span-2 text-sm font-semibold">Topik <span className="font-normal text-[color:var(--hx-7184a1)]">(pisahkan dengan koma)</span><input value={values.topics} onChange={(event) => update('topics', event.target.value)} className={field} placeholder="SQL, Excel, Data Visualization" /></label>
          <label className="sm:col-span-2 text-sm font-semibold">Tautan pendaftaran<input type="url" required value={values.registrationUrl} onChange={(event) => update('registrationUrl', event.target.value)} className={field} placeholder="https://penyelenggara.id/program" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Wajib HTTPS. Tautan hanya dibuka setelah pengguna login.</span></label>
          <label className="sm:col-span-2 text-sm font-semibold">Deskripsi program<textarea required minLength={30} maxLength={30000} rows={10} value={values.description} onChange={(event) => update('description', event.target.value)} className={`${field} resize-y leading-6`} placeholder="Jelaskan materi, jadwal, persyaratan peserta, fasilitas, dan ketentuan penting." /></label>
          <label className="sm:col-span-2 flex items-center gap-3 rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f7faff)] px-4 py-3 text-sm font-semibold"><input type="checkbox" checked={values.certificateAvailable} onChange={(event) => update('certificateAvailable', event.target.checked)} className="h-4 w-4" />Program menyediakan sertifikat</label>
        </div>

        <div className="mt-4 rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f7faff)] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold">Gambar program <span className="font-normal text-[color:var(--hx-7184a1)]">(opsional)</span></p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">JPG, PNG, atau WebP · maksimal 5 MB.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-bold text-brand-700"><ImagePlus className="h-4 w-4" />Pilih gambar<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} className="sr-only" /></label></div>{preview && !removeImage && <div className="mt-4 overflow-hidden rounded-xl border bg-white"><Image src={preview} alt="Pratinjau program" width={1000} height={600} unoptimized className="max-h-72 w-full object-contain" /><button type="button" onClick={clearImage} className="w-full border-t px-3 py-2 text-xs font-bold text-red-600">Hapus gambar</button></div>}<label className="mt-4 block text-sm font-semibold">Teks alternatif gambar<input value={values.imageAlt} onChange={(event) => update('imageAlt', event.target.value)} className={field} placeholder="Poster Bootcamp Data Analyst" /></label></div>

        <div className="mt-5 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-end sm:justify-between"><label className="text-sm font-semibold">Status<select value={values.status} onChange={(event) => update('status', event.target.value as FormState['status'])} className={`${field} min-w-48`}><option value="draft">Draft</option><option value="published">Terbitkan</option></select></label><button disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white disabled:opacity-60">{loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{editing ? 'Simpan Perubahan' : 'Simpan Program'}</button></div>
      </form>

      <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Daftar program</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{initialPrograms.length} program buatan admin</p></div><Link href="/bootcamp" target="_blank" className="inline-flex items-center gap-2 text-xs font-bold text-brand-700">Lihat publik <Eye className="h-4 w-4" /></Link></div><div className="mt-5 space-y-3">{initialPrograms.length === 0 ? <div className="rounded-xl border border-dashed px-5 py-12 text-center"><GraduationCap className="mx-auto h-7 w-7 text-[color:var(--hx-78a4e9)]" /><p className="mt-3 text-sm font-bold">Belum ada program</p></div> : initialPrograms.map((program) => <article key={program.id} className="rounded-xl border border-[color:var(--hx-e1eaf6)] p-4"><div className="flex flex-wrap gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${program.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{program.status === 'published' ? 'TERBIT' : 'DRAFT'}</span><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{trainingModeLabels[program.deliveryMode]}</span></div><h3 className="mt-2 font-bold leading-6">{program.title}</h3><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{program.providerName}</p><div className="mt-4 flex flex-wrap gap-2 border-t pt-3"><button type="button" onClick={() => edit(program)} className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-edf4ff)] px-3 py-2 text-xs font-bold text-brand-700"><Pencil className="h-3.5 w-3.5" />Edit</button>{program.status === 'published' && <Link href={`/bootcamp/${program.slug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold"><Eye className="h-3.5 w-3.5" />Lihat</Link>}<button type="button" onClick={() => setPendingDelete(program)} className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-red-600"><Trash2 className="h-3.5 w-3.5" />Hapus</button></div></article>)}</div></section>
    </div>
    <ConfirmationDialog open={pendingDelete !== null} variant="danger" title="Hapus program ini?" description="Program dan gambar terkait akan dihapus permanen." confirmLabel="Ya, Hapus Program" cancelLabel="Batal" busy={deleting} details={pendingDelete ? <p className="font-bold">{pendingDelete.title} · {pendingDelete.providerName}</p> : null} onCancel={() => { if (!deleting) setPendingDelete(null) }} onConfirm={remove} />
  </>
}
