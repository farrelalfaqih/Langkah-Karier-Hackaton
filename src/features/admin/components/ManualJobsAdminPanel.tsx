'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  Eye,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BriefcaseBusiness } from '@/components/ui/theme-icons'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type { ManualJobPayload } from '@/features/jobs/admin'

export type AdminManualJob = {
  id: string
  payload: ManualJobPayload
  status: 'active' | 'closed'
  expiresAt: string
  updatedAt: string
  hasDescriptionImage: boolean
  descriptionImageAlt: string | null
}

type FormState = {
  title: string
  company: string
  city: string
  locationText: string
  employmentType: ManualJobPayload['employmentType']
  workMode: ManualJobPayload['workMode']
  careerLevel: ManualJobPayload['careerLevel']
  descriptionText: string
  skills: string
  applicationMethod: 'website' | 'email'
  applyUrl: string
  applicationEmail: string
  expiresOn: string
  status: 'active' | 'closed'
  descriptionImageAlt: string
}

function defaultExpiry() {
  const date = new Date()
  date.setDate(date.getDate() + 30)
  return date.toISOString().slice(0, 10)
}

function emptyForm(): FormState {
  return {
    title: '', company: '', city: '', locationText: '', employmentType: 'full_time',
    workMode: 'onsite', careerLevel: 'unknown', descriptionText: '', skills: '',
    applicationMethod: 'website', applyUrl: '', applicationEmail: '',
    expiresOn: defaultExpiry(), status: 'active', descriptionImageAlt: '',
  }
}

const fieldClass = 'mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 text-sm outline-none focus:border-brand-500'

export function ManualJobsAdminPanel({ initialJobs }: { initialJobs: AdminManualJob[] }) {
  const router = useRouter()
  const formRef = React.useRef<HTMLFormElement>(null)
  const [editing, setEditing] = React.useState<AdminManualJob | null>(null)
  const [values, setValues] = React.useState<FormState>(() => emptyForm())
  const [preview, setPreview] = React.useState<string | null>(null)
  const [removeImage, setRemoveImage] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = React.useState<AdminManualJob | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => () => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
  }, [preview])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function resetEditor() {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setEditing(null); setValues(emptyForm()); setPreview(null); setRemoveImage(false); setError(null)
    formRef.current?.reset()
  }

  function editJob(job: AdminManualJob) {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    const payload = job.payload
    setEditing(job)
    setValues({
      title: payload.title,
      company: payload.company,
      city: payload.city ?? '',
      locationText: payload.locationText,
      employmentType: payload.employmentType,
      workMode: payload.workMode,
      careerLevel: payload.careerLevel,
      descriptionText: payload.descriptionText,
      skills: payload.skills.join(', '),
      applicationMethod: payload.applicationEmail ? 'email' : 'website',
      applyUrl: payload.applyUrl ?? '',
      applicationEmail: payload.applicationEmail ?? '',
      expiresOn: job.expiresAt.slice(0, 10),
      status: job.status,
      descriptionImageAlt: job.descriptionImageAlt ?? '',
    })
    setPreview(job.hasDescriptionImage ? `/api/jobs/images/${job.id}` : null)
    setRemoveImage(false); setError(null); setSuccess(null)
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function selectImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(file)); setRemoveImage(false)
  }

  function removeSelectedImage() {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
    const input = formRef.current?.querySelector<HTMLInputElement>('input[name="descriptionImage"]')
    if (input) input.value = ''
    setPreview(null); setRemoveImage(true)
  }

  async function saveJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setLoading(true); setError(null); setSuccess(null)
    const form = new FormData(event.currentTarget)
    Object.entries(values).forEach(([key, value]) => form.set(key, value))
    form.set('removeDescriptionImage', String(removeImage))
    try {
      const response = await fetch(editing ? `/api/admin/jobs/${editing.id}` : '/api/admin/jobs', {
        method: editing ? 'PATCH' : 'POST',
        body: form,
      })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error ?? 'Lowongan gagal disimpan.')
      setSuccess(values.status === 'active' ? 'Lowongan berhasil disimpan dan tampil di katalog.' : 'Lowongan berhasil disimpan sebagai nonaktif.')
      resetEditor(); router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Lowongan gagal disimpan.')
    } finally {
      setLoading(false)
    }
  }

  async function deleteJob() {
    if (!pendingDelete) return
    setDeleting(true); setError(null)
    try {
      const response = await fetch(`/api/admin/jobs/${pendingDelete.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error ?? 'Lowongan gagal dihapus.')
      if (editing?.id === pendingDelete.id) resetEditor()
      setPendingDelete(null); setSuccess('Lowongan berhasil dihapus.'); router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Lowongan gagal dihapus.')
    } finally {
      setDeleting(false)
    }
  }

  return <>
    {(error || success) && (
      <div role={error ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
        {error ?? success}
      </div>
    )}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.12fr)_minmax(360px,.88fr)]">
      <form ref={formRef} onSubmit={saveJob} className="scroll-mt-24 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><BriefcaseBusiness className="h-5 w-5" /></span>
            <div><h2 className="font-bold text-[color:var(--hx-091b4a)]">{editing ? 'Edit lowongan' : 'Tambah lowongan'}</h2><p className="text-xs text-[color:var(--hx-607ca7)]">Lowongan aktif langsung tampil di katalog publik.</p></div>
          </div>
          {editing && <button type="button" onClick={resetEditor} className="rounded-lg border border-[color:var(--hx-d9e5f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]">Lowongan baru</button>}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Judul posisi<input value={values.title} onChange={(event) => update('title', event.target.value)} required minLength={3} maxLength={200} className={fieldClass} placeholder="Contoh: Finance Staff" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Perusahaan<input value={values.company} onChange={(event) => update('company', event.target.value)} required minLength={2} maxLength={200} className={fieldClass} placeholder="Nama perusahaan" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Lokasi tampil<input value={values.locationText} onChange={(event) => update('locationText', event.target.value)} required maxLength={300} className={fieldClass} placeholder="Jakarta Selatan, DKI Jakarta" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Kota <span className="font-normal text-[color:var(--hx-7184a1)]">(opsional)</span><input value={values.city} onChange={(event) => update('city', event.target.value)} maxLength={160} className={fieldClass} placeholder="Jakarta" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Tipe pekerjaan<select value={values.employmentType} onChange={(event) => update('employmentType', event.target.value as FormState['employmentType'])} className={fieldClass}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Kontrak</option><option value="internship">Magang</option><option value="temporary">Sementara</option><option value="unknown">Tidak disebutkan</option></select></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Cara kerja<select value={values.workMode} onChange={(event) => update('workMode', event.target.value as FormState['workMode'])} className={fieldClass}><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option><option value="unknown">Tidak disebutkan</option></select></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Level karier<select value={values.careerLevel} onChange={(event) => update('careerLevel', event.target.value as FormState['careerLevel'])} className={fieldClass}><option value="unknown">Tidak disebutkan</option><option value="internship">Magang</option><option value="fresh_graduate">Fresh graduate</option><option value="junior">Junior</option><option value="mid">Menengah</option><option value="senior">Senior</option></select></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Tayang sampai<input type="date" value={values.expiresOn} onChange={(event) => update('expiresOn', event.target.value)} required className={fieldClass} /></label>
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Keahlian <span className="font-normal text-[color:var(--hx-7184a1)]">(pisahkan dengan koma)</span><input value={values.skills} onChange={(event) => update('skills', event.target.value)} className={fieldClass} placeholder="Microsoft Excel, Akuntansi, Komunikasi" /></label>
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Deskripsi pekerjaan<textarea value={values.descriptionText} onChange={(event) => update('descriptionText', event.target.value)} required minLength={20} maxLength={20000} rows={10} className={`${fieldClass} resize-y leading-6`} placeholder="Jelaskan tanggung jawab, persyaratan, dan informasi penting lainnya." /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Cara menerima lamaran<select value={values.applicationMethod} onChange={(event) => update('applicationMethod', event.target.value as FormState['applicationMethod'])} className={fieldClass}><option value="website">Melalui website</option><option value="email">Melalui email</option></select></label>
          {values.applicationMethod === 'website' ? (
            <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Tautan melamar<input type="url" value={values.applyUrl} onChange={(event) => update('applyUrl', event.target.value)} required maxLength={2048} className={fieldClass} placeholder="https://perusahaan.co.id/karier/posisi" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Wajib HTTPS.</span></label>
          ) : (
            <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Email tujuan lamaran<input type="email" value={values.applicationEmail} onChange={(event) => update('applicationEmail', event.target.value)} required maxLength={254} className={fieldClass} placeholder="recruitment@perusahaan.co.id" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Tombol akan membuka aplikasi email pengguna.</span></label>
          )}
          <p className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-[color:var(--hx-405c87)]">Halaman detail tetap memiliki satu tombol melamar. Teks dan tujuannya otomatis menyesuaikan cara yang dipilih.</p>
        </div>

        <div className="mt-4 rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f7faff)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm font-bold text-[color:var(--hx-20375c)]">Gambar pendukung deskripsi <span className="font-normal text-[color:var(--hx-7184a1)]">(opsional)</span></p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">JPG, PNG, atau WebP · maksimal 5 MB.</p></div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[color:var(--hx-bfd3f1)] bg-white px-3 py-2 text-xs font-bold text-brand-700"><ImagePlus className="h-4 w-4" />Pilih gambar<input name="descriptionImage" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} className="sr-only" /></label>
          </div>
          {preview && !removeImage && <div className="mt-4 overflow-hidden rounded-xl border border-[color:var(--hx-d7e3f3)] bg-white"><Image src={preview} alt="Pratinjau gambar lowongan" width={1000} height={600} unoptimized className="max-h-72 w-full object-contain" /><button type="button" onClick={removeSelectedImage} className="w-full border-t border-[color:var(--hx-e3ebf6)] px-3 py-2 text-xs font-bold text-red-600">Hapus gambar</button></div>}
          <label className="mt-4 block text-sm font-semibold text-[color:var(--hx-20375c)]">Teks alternatif gambar<input value={values.descriptionImageAlt} onChange={(event) => update('descriptionImageAlt', event.target.value)} maxLength={200} className={fieldClass} placeholder="Contoh: Poster lowongan Finance Staff" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Jika kosong, sistem membuat teks alternatif dari judul dan perusahaan.</span></label>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-[color:var(--hx-e7eef8)] pt-5 sm:flex-row sm:items-end sm:justify-between">
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Status<select value={values.status} onChange={(event) => update('status', event.target.value as FormState['status'])} className={`${fieldClass} min-w-48`}><option value="active">Aktif — tampil publik</option><option value="closed">Nonaktif — disembunyikan</option></select></label>
          <button disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60">{loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{editing ? 'Simpan Perubahan' : 'Publikasikan Lowongan'}</button>
        </div>
      </form>

      <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-[color:var(--hx-091b4a)]">Lowongan buatan admin</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{initialJobs.length} lowongan manual</p></div><Link href="/lowongan" target="_blank" className="inline-flex items-center gap-2 text-xs font-bold text-brand-700">Lihat katalog <Eye className="h-4 w-4" /></Link></div>
        <div className="mt-5 space-y-3">
          {initialJobs.length === 0 ? <div className="rounded-xl border border-dashed border-[color:var(--hx-cbdcf3)] px-5 py-12 text-center"><Plus className="mx-auto h-7 w-7 text-[color:var(--hx-78a4e9)]" /><p className="mt-3 text-sm font-bold text-[color:var(--hx-20375c)]">Belum ada lowongan manual</p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Lowongan dari crawler tetap berada di katalog.</p></div> : initialJobs.map((job) => <article key={job.id} className="rounded-xl border border-[color:var(--hx-e1eaf6)] p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${job.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{job.status === 'active' ? 'AKTIF' : 'NONAKTIF'}</span>{job.hasDescriptionImage && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">BERGAMBAR</span>}</div><h3 className="mt-2 font-bold leading-6 text-heading">{job.payload.title}</h3><p className="mt-1 text-xs font-semibold text-[color:var(--hx-607ca7)]">{job.payload.company}</p><p className="mt-1 text-[11px] text-[color:var(--hx-8494aa)]">Tayang sampai {new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(job.expiresAt))}</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--hx-edf2f8)] pt-3"><button type="button" onClick={() => editJob(job)} className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-edf4ff)] px-3 py-2 text-xs font-bold text-brand-700"><Pencil className="h-3.5 w-3.5" />Edit</button>{job.status === 'active' && <Link href={`/lowongan/${job.id}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--hx-dbe6f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]"><Eye className="h-3.5 w-3.5" />Lihat</Link>}<button type="button" onClick={() => setPendingDelete(job)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-red-600"><Trash2 className="h-3.5 w-3.5" />Hapus</button></div>
          </article>)}
        </div>
      </section>
    </div>

    <ConfirmationDialog open={pendingDelete !== null} variant="danger" title="Hapus lowongan ini?" description="Lowongan, gambar, dan simpanan terkait akan dihapus permanen." confirmLabel="Ya, Hapus Lowongan" cancelLabel="Batal" busy={deleting} details={pendingDelete ? <p className="font-bold text-[color:var(--hx-263756)]">{pendingDelete.payload.title} · {pendingDelete.payload.company}</p> : null} onCancel={() => { if (!deleting) setPendingDelete(null) }} onConfirm={deleteJob} />
  </>
}
