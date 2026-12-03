'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRightIcon, CheckIcon } from 'lucide-react'
import { CoinsIcon, FilePenLineIcon, FileUpIcon, LockKeyholeIcon } from '@/components/ui/illustrated-icons'

import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type { CareerLevel } from '../types/analysis.types'
import { getRoleSuggestions } from '../lib/role-taxonomy'
import { CareerLevelSelector } from './CareerLevelSelector'
import { UploadZone } from './UploadZone'

interface FormErrors { cvFile?: string; targetRole?: string; careerLevel?: string; general?: string }

export interface AnalysisResumeOption {
  id: string
  title: string
  targetRole: string
  careerLevel: string
  completion: number
  updatedAt: string
}

function normalizeCareerLevel(value: string): CareerLevel | null {
  const normalized = value.trim().toLocaleLowerCase('id-ID').replace(/[\s-]+/g, '_')
  if (normalized === 'magang') return 'internship'
  if (normalized === 'fresh_graduate') return 'fresh_graduate'
  if (normalized === 'junior') return 'junior'
  if (normalized === 'mid_level') return 'mid_level'
  if (normalized === 'senior') return 'senior'
  return null
}

export function AnalysisRequestForm({ creditBalance, creditsPerReport, resumeOptions, initialSource = 'upload' }: {
  creditBalance: number
  creditsPerReport: number
  resumeOptions: AnalysisResumeOption[]
  initialSource?: 'upload' | 'builder'
}) {
  const router = useRouter()
  const [source, setSource] = React.useState<'upload' | 'builder'>(initialSource)
  const [cvFile, setCvFile] = React.useState<File | null>(null)
  const [selectedResumeId, setSelectedResumeId] = React.useState('')
  const [targetRole, setTargetRole] = React.useState('')
  const [roleSuggestionsOpen, setRoleSuggestionsOpen] = React.useState(false)
  const roleSuggestions = React.useMemo(() => {
    const query = targetRole.trim().toLowerCase()
    if (query.length < 2) return []
    return getRoleSuggestions().filter(suggestion => suggestion.includes(query)).slice(0, 6)
  }, [targetRole])
  const [careerLevel, setCareerLevel] = React.useState<CareerLevel | null>(null)
  const [jobDescription, setJobDescription] = React.useState('')
  const [errors, setErrors] = React.useState<FormErrors>({})
  const [loading, setLoading] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const idempotencyKey = React.useRef(crypto.randomUUID())
  const selectedResume = resumeOptions.find((resume) => resume.id === selectedResumeId)
  const hasCvSource = source === 'upload' ? Boolean(cvFile) : Boolean(selectedResumeId)
  const isValid = Boolean(hasCvSource && targetRole.trim().length >= 2 && careerLevel && creditBalance >= creditsPerReport)

  function selectSource(nextSource: 'upload' | 'builder') {
    setSource(nextSource)
    setErrors((current) => ({ ...current, cvFile: undefined, general: undefined }))
  }

  function selectResume(resumeId: string) {
    setSelectedResumeId(resumeId)
    const selected = resumeOptions.find((resume) => resume.id === resumeId)
    if (!selected) return
    if (selected.targetRole.trim()) setTargetRole(selected.targetRole)
    const nextCareerLevel = normalizeCareerLevel(selected.careerLevel)
    if (nextCareerLevel) setCareerLevel(nextCareerLevel)
  }

  function validate() {
    const next: FormErrors = {}
    if (source === 'upload') {
      if (!cvFile) next.cvFile = 'CV wajib diunggah.'
      else if (cvFile.type !== 'application/pdf') next.cvFile = 'File harus berformat PDF.'
      else if (cvFile.size > 5 * 1024 * 1024) next.cvFile = 'Ukuran file maksimal 5 MB.'
    } else if (!selectedResumeId) {
      next.cvFile = 'Pilih salah satu CV dari CV Saya.'
    }
    if (targetRole.trim().length < 2) next.targetRole = 'Posisi target minimal 2 karakter.'
    if (!careerLevel) next.careerLevel = 'Pilih level karier kamu.'
    if (creditBalance < creditsPerReport) next.general = `Analisis CV membutuhkan ${creditsPerReport} kredit. Tambah kredit terlebih dahulu.`
    setErrors(next)
    return Object.keys(next).length === 0
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate()) return
    setConfirmOpen(true)
  }

  async function confirmAndSubmit() {
    if (!validate()) {
      setConfirmOpen(false)
      return
    }
    setLoading(true)
    setErrors({})
    const form = new FormData()
    if (source === 'upload') form.append('cvFile', cvFile!)
    else form.append('resumeId', selectedResumeId)
    form.append('targetRole', targetRole.trim())
    form.append('careerLevel', careerLevel!)
    form.append('accessMethod', 'credit')
    form.append('idempotencyKey', idempotencyKey.current)
    if (jobDescription.trim()) form.append('jobDescription', jobDescription.trim())
    try {
      const response = await fetch('/api/analysis-requests', { method: 'POST', body: form })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        if (response.status === 409 && body?.analysisId) {
          setConfirmOpen(false)
          return router.push(`/dashboard/analisis/${body.analysisId}`)
        }
        throw new Error(body?.error ?? 'Gagal membuat permintaan analisis.')
      }
      idempotencyKey.current = crypto.randomUUID()
      setConfirmOpen(false)
      router.push(`/dashboard/analisis/${body.analysisId}`)
      router.refresh()
    } catch (cause) {
      setConfirmOpen(false)
      setErrors({ general: cause instanceof Error ? cause.message : 'Terjadi kesalahan. Coba lagi.' })
    } finally {
      setLoading(false)
    }
  }

  return <form onSubmit={submit} noValidate className="min-w-0 space-y-5 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 shadow-[0_8px_28px_rgba(35,90,165,.045)] sm:p-6">
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-bold text-[color:var(--hx-091b4a)]">Pilih sumber CV</h2><p className="inline-flex items-center gap-1.5 text-[11px] text-[color:var(--hx-607ca7)]"><LockKeyholeIcon className="h-3.5 w-3.5 text-[color:var(--hx-5875a7)]" />Data hanya digunakan untuk analisis</p></div>
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[color:var(--hx-f1f5fd)] p-1.5" role="tablist" aria-label="Sumber CV">
        <button type="button" role="tab" aria-controls="cv-source-panel" aria-selected={source === 'upload'} onClick={() => selectSource('upload')} disabled={loading} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${source === 'upload' ? 'bg-white text-brand-700 shadow-sm ring-1 ring-[color:var(--hx-cfe0f7)]' : 'text-[color:var(--hx-647893)] hover:text-brand-700'}`}><FileUpIcon className="h-4 w-4" />Unggah PDF</button>
        <button type="button" role="tab" aria-controls="cv-source-panel" aria-selected={source === 'builder'} onClick={() => selectSource('builder')} disabled={loading} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${source === 'builder' ? 'bg-white text-brand-700 shadow-sm ring-1 ring-[color:var(--hx-cfe0f7)]' : 'text-[color:var(--hx-647893)] hover:text-brand-700'}`}><FilePenLineIcon className="h-4 w-4" />Pilih dari CV Saya</button>
      </div>
      <div id="cv-source-panel" role="tabpanel" className="mt-4">
        {source === 'upload' ? (
          <UploadZone value={cvFile} onChange={setCvFile} error={errors.cvFile} disabled={loading} />
        ) : resumeOptions.length > 0 ? (
          <div className="space-y-2">
            <label htmlFor="savedResume" className="block text-sm font-semibold text-[color:var(--hx-091b4a)]">CV yang akan dianalisis</label>
            <select id="savedResume" value={selectedResumeId} onChange={(event) => selectResume(event.target.value)} disabled={loading} className="w-full rounded-lg border border-[color:var(--hx-d1dced)] bg-white px-3 py-3 text-sm text-[color:var(--hx-091b4a)] outline-none focus:border-brand-500">
              <option value="">Pilih CV dari CV Saya</option>
              {resumeOptions.map((resume) => <option key={resume.id} value={resume.id}>{resume.title} · {resume.completion}% lengkap{resume.targetRole ? ` · ${resume.targetRole}` : ''}</option>)}
            </select>
            {selectedResume ? <div className="rounded-lg border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f7faff)] px-3 py-2.5 text-xs text-[color:var(--hx-536785)]"><span className="font-semibold text-[color:var(--hx-233657)]">{selectedResume.title}</span> · diperbarui {new Date(selectedResume.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} · kelengkapan {selectedResume.completion}%</div> : null}
            {errors.cvFile && <p className="text-xs text-red-600">{errors.cvFile}</p>}
            <p className="text-[11px] leading-4 text-[color:var(--hx-607ca7)]">Sistem memakai versi draft terbaru. Kamu tidak perlu mengunduh lalu mengunggah PDF kembali.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[color:var(--hx-cbdaf0)] bg-[color:var(--hx-f8fbff)] px-5 py-8 text-center"><FilePenLineIcon className="mx-auto h-8 w-8 text-[color:var(--hx-8aa2c7)]" /><p className="mt-3 text-sm font-semibold text-[color:var(--hx-263756)]">Belum ada CV tersimpan</p><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Buat CV terlebih dahulu atau gunakan opsi Unggah PDF.</p><Link href="/dashboard/buat-cv" className="mt-4 inline-flex rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">Buat CV</Link></div>
        )}
      </div>
    </div>
    <div className="space-y-1.5"><label htmlFor="targetRole" className="block text-sm font-semibold text-[color:var(--hx-091b4a)]">Posisi yang Dilamar <span className="text-red-500">*</span></label><div className="relative"><input id="targetRole" value={targetRole} onChange={(event) => { setTargetRole(event.target.value); setRoleSuggestionsOpen(true) }} onFocus={() => setRoleSuggestionsOpen(true)} onBlur={() => setRoleSuggestionsOpen(false)} disabled={loading} maxLength={100} placeholder="Contoh: Data Analyst, Marketing Specialist, Software Engineer, dll." className="min-h-12 w-full rounded-xl border border-[color:var(--hx-d1dced)] px-3 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100" />{roleSuggestionsOpen && roleSuggestions.length > 0 && (<ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-[color:var(--hx-d1dced)] bg-white py-1 shadow-lg"><li className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--hx-8b99ad)]">Saran posisi — tetap bebas menulis apa pun</li>{roleSuggestions.map((suggestion) => <li key={suggestion}><button type="button" className="block w-full truncate px-3 py-2 text-left text-sm text-[color:var(--hx-091b4a)] hover:bg-brand-50" onMouseDown={(event) => { event.preventDefault(); setTargetRole(suggestion); setRoleSuggestionsOpen(false) }}>{suggestion}</button></li>)}</ul>)}</div>{errors.targetRole && <p className="text-xs text-red-600">{errors.targetRole}</p>}</div>
    <div className="space-y-2"><p className="text-sm font-semibold text-[color:var(--hx-091b4a)]">Level Karier <span className="text-red-500">*</span></p><CareerLevelSelector value={careerLevel} onChange={setCareerLevel} disabled={loading} error={errors.careerLevel} /></div>
    <div className="space-y-1.5"><label htmlFor="jobDescription" className="block text-sm font-semibold text-[color:var(--hx-091b4a)]">Deskripsi Pekerjaan <span className="text-xs font-normal text-[color:var(--hx-607ca7)]">(opsional)</span></label><div className="relative"><textarea id="jobDescription" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} disabled={loading} maxLength={3000} rows={3} placeholder="Tempel job description agar hasil lebih relevan..." className="w-full resize-y rounded-xl border border-[color:var(--hx-d1dced)] px-3 py-2.5 pb-7 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100" /><span className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-[color:var(--hx-8b99ad)]">{jobDescription.length}/3000</span></div></div>

    <section className="rounded-xl border border-brand-200 bg-gradient-to-br from-white to-[color:var(--hx-eef5ff)] p-4">
      <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="icon-tile flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><CoinsIcon className="icon-art h-5 w-5" /></span><div><p className="text-sm font-bold text-[color:var(--hx-091b4a)]">Kredit</p><p className="text-xs text-[color:var(--hx-647893)]">{creditsPerReport} kredit akan digunakan setelah analisis berhasil.</p></div></div><div className="text-right"><p className="text-[10px] font-semibold text-brand-600">Kredit Tersedia</p><p className="text-3xl font-extrabold text-brand-700">{creditBalance}</p></div></div>
      <div className="mt-4 grid gap-2 text-xs text-[color:var(--hx-40547b)] sm:grid-cols-2"><span className="flex items-center gap-1.5"><CheckIcon className="h-4 w-4 text-emerald-500" />Reservasi aman saat proses berjalan</span><span className="flex items-center gap-1.5"><CheckIcon className="h-4 w-4 text-emerald-500" />Otomatis kembali jika AI gagal</span></div>
      {creditBalance < creditsPerReport && <Link href="/dashboard/saldo" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-700">Aktifkan paket atau tambah kredit <ArrowRightIcon className="h-3.5 w-3.5" /></Link>}
    </section>

    {errors.general && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errors.general}</div>}
    <Button type="submit" size="lg" disabled={!isValid || loading} className="w-full rounded-lg bg-brand-600 text-sm font-semibold hover:bg-brand-700">{loading ? 'Memproses...' : `Gunakan ${creditsPerReport} Kredit & Analisis`} {!loading && <ArrowRightIcon className="h-4 w-4" />}</Button>
    <p className="text-center text-[11px] text-[color:var(--hx-607ca7)]">Request gagal, timeout, atau duplikat tidak mengurangi kredit.</p>
    <ConfirmationDialog
      open={confirmOpen}
      variant="credit"
      title="Mulai analisis CV sekarang?"
      description={`Sistem akan mereservasi ${creditsPerReport} Kredit dan mulai menganalisis CV untuk posisi ${targetRole.trim()}. Kredit hanya dipotong setelah analisis berhasil.`}
      confirmLabel={`Ya, gunakan ${creditsPerReport} Kredit`}
      busy={loading}
      details={<div className="space-y-2"><div className="flex justify-between gap-3"><span>Sumber CV</span><strong className="text-right text-[color:var(--hx-263756)]">{source === 'upload' ? cvFile?.name : selectedResume?.title}</strong></div><div className="flex justify-between gap-3"><span>Level karier</span><strong className="text-right capitalize text-[color:var(--hx-263756)]">{careerLevel?.replace('_', ' ')}</strong></div><div className="flex justify-between gap-3 border-t border-[color:var(--hx-dce9fb)] pt-2"><span>Sisa setelah reservasi</span><strong className="text-brand-700">{creditBalance - creditsPerReport} Kredit</strong></div></div>}
      notice={<><strong className="block">Kreditmu tetap aman</strong><span className="mt-0.5 block text-xs text-emerald-700">Kredit otomatis dikembalikan jika analisis tidak berhasil.</span></>}
      onCancel={() => {
        if (!loading) setConfirmOpen(false)
      }}
      onConfirm={confirmAndSubmit}
    />
  </form>
}
