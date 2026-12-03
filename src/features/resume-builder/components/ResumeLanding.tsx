'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import {
  EyeIcon,
  FilePlus2Icon,
  FileUpIcon,
  Grid2X2Icon,
  ListIcon,
  PencilIcon,
  PlusIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenIcon, FilePenLineIcon, SparklesIcon } from '@/components/ui/theme-icons'
import { CheckCircle2Icon, DownloadIcon, FileTextIcon, SearchIcon, Trash2Icon } from '@/components/ui/illustrated-icons'

import { DashboardHero } from '@/components/dashboard/DashboardHero'
import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { cn } from '@/lib/utils'
import type { ResumeListItem, ResumeTemplateKey } from '../types'
import { ResumePreview } from './ResumePreview'

export interface AnalysisDraftOption {
  id: string
  targetRole: string
  careerLevel: string
  createdAt: string
}

interface ResumeLandingProps {
  initialItems: ResumeListItem[]
  analysisOptions?: AnalysisDraftOption[]
  initialAnalysisId?: string
}

type SortMode = 'newest' | 'oldest' | 'name'
type ViewMode = 'grid' | 'list'
type PendingAction = { kind: 'create' } | { kind: 'delete'; item: ResumeListItem }

const templateLabels: Record<ResumeTemplateKey, string> = {
  professional: 'Profesional',
  modern: 'Modern',
  minimalist: 'Minimalis',
  creative: 'Kreatif',
}

const templateBadge: Record<ResumeTemplateKey, string> = {
  professional: 'bg-emerald-50 text-emerald-700',
  modern: 'bg-blue-50 text-blue-700',
  minimalist: 'bg-slate-100 text-slate-700',
  creative: 'bg-violet-50 text-violet-700',
}

const selectClass = 'h-11 rounded-xl border border-[color:var(--hx-d5e1f1)] bg-white px-3 text-xs font-semibold text-[color:var(--hx-344866)] outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

function formatUpdatedAt(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))
}

function ResumeThumbnail({ item }: { item: ResumeListItem }) {
  return (
    <div className="relative h-48 overflow-hidden rounded-xl border border-[color:var(--hx-e0e8f3)] bg-[color:var(--hx-eef4fb)]">
      <div className="absolute left-1/2 top-2 w-[222%] -translate-x-1/2 origin-top [zoom:.45]">
        <ResumePreview content={item.content} templateKey={item.templateKey} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white/85 to-transparent" />
      {item.completion < 100 && (
        <span className="absolute right-2 top-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
          Draft {item.completion}%
        </span>
      )}
    </div>
  )
}

export function ResumeLanding({ initialItems, analysisOptions, initialAnalysisId }: ResumeLandingProps) {
  const router = useRouter()
  const [items, setItems] = React.useState(initialItems)
  const [creating, setCreating] = React.useState(false)
  const [draftingAnalysis, setDraftingAnalysis] = React.useState(false)
  const [importingCv, setImportingCv] = React.useState(false)
  const [selectedAnalysisId, setSelectedAnalysisId] = React.useState(() => {
    if (initialAnalysisId && analysisOptions?.some((option) => option.id === initialAnalysisId)) {
      return initialAnalysisId
    }
    return analysisOptions?.[0]?.id ?? ''
  })
  const highlightedFromFocus = Boolean(
    initialAnalysisId && analysisOptions?.some((option) => option.id === initialAnalysisId),
  )
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState('')
  const [template, setTemplate] = React.useState<'all' | ResumeTemplateKey>('all')
  const [sort, setSort] = React.useState<SortMode>('newest')
  const [view, setView] = React.useState<ViewMode>('grid')
  const [pendingAction, setPendingAction] = React.useState<PendingAction | null>(null)

  const visibleItems = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return items
      .filter((item) => {
        const matchesQuery = !normalizedQuery || `${item.title} ${item.targetRole}`.toLowerCase().includes(normalizedQuery)
        const matchesTemplate = template === 'all' || item.templateKey === template
        return matchesQuery && matchesTemplate
      })
      .sort((left, right) => {
        if (sort === 'name') return left.title.localeCompare(right.title, 'id')
        const difference = new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
        return sort === 'newest' ? difference : -difference
      })
  }, [items, query, sort, template])

  async function createResume() {
    setCreating(true)
    setError(null)
    try {
      const response = await fetch('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey: 'professional' }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body?.resumeId) throw new Error(body?.error ?? 'CV baru belum berhasil dibuat.')
      router.push(`/dashboard/buat-cv/${body.resumeId}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'CV baru belum berhasil dibuat.')
      setCreating(false)
    }
  }

  async function removeResume(item: ResumeListItem) {
    setError(null)
    try {
      const response = await fetch(`/api/resumes/${item.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'CV belum berhasil dihapus.')
      setItems((current) => current.filter((resume) => resume.id !== item.id))
      setPendingAction(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'CV belum berhasil dihapus.')
      setPendingAction(null)
    }
  }

  async function importCvFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || importingCv) return

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setError('File harus berupa PDF.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Ukuran file maksimal 10 MB.')
      return
    }

    setImportingCv(true)
    setError(null)
    try {
      const form = new FormData()
      form.set('file', file)
      const response = await fetch('/api/resumes/import-cv', { method: 'POST', body: form })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body?.resumeId) {
        throw new Error(body?.error ?? 'Impor CV belum berhasil.')
      }
      router.push(`/dashboard/buat-cv/${body.resumeId}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impor CV belum berhasil.')
      setImportingCv(false)
    }
  }

  async function createDraftFromAnalysis() {
    const analysisId = selectedAnalysisId
    if (!analysisId || draftingAnalysis) return
    setDraftingAnalysis(true)
    setError(null)
    try {
      const draftResponse = await fetch('/api/resumes/draft-from-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisId }),
      })
      const draftBody = await draftResponse.json().catch(() => null)
      if (!draftResponse.ok || !draftBody?.draft) {
        throw new Error(draftBody?.error ?? 'Konversi analisis menjadi draft CV belum berhasil.')
      }

      const option = analysisOptions?.find((item) => item.id === analysisId)
      const title = `CV ${option?.targetRole || 'Baru'}`.slice(0, 80)

      const createResponse = await fetch('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, templateKey: 'professional', sourceAnalysisId: analysisId }),
      })
      const createBody = await createResponse.json().catch(() => null)
      if (!createResponse.ok || !createBody?.resumeId) {
        throw new Error(createBody?.error ?? 'Draft CV belum berhasil dibuat.')
      }
      const resumeId: string = createBody.resumeId

      const saveResponse = await fetch(`/api/resumes/${resumeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          templateKey: 'professional',
          editorStep: 3,
          content: draftBody.draft,
        }),
      })
      if (!saveResponse.ok) {
        const saveBody = await saveResponse.json().catch(() => null)
        throw new Error(saveBody?.error ?? 'Draft CV belum berhasil disimpan.')
      }

      router.push(`/dashboard/buat-cv/${resumeId}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Konversi analisis menjadi draft CV belum berhasil.')
      setDraftingAnalysis(false)
    }
  }

  function confirmPendingAction() {
    if (!pendingAction) return
    if (pendingAction.kind === 'create') {
      setPendingAction(null)
      void createResume()
      return
    }
    void removeResume(pendingAction.item)
  }

  return (
    <div className="mx-auto max-w-[1480px]">
      <DashboardHero
        eyebrowIcon={<FilePenLineIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        eyebrow="CV Builder Langkah Karier"
        title="CV Saya"
        description="Kelola semua CV dalam satu tempat. Buat CV profesional siap rekruter dengan template rapi dan bantuan AI."
        quote="CV rapi dan relevan membuka lebih banyak peluang interview!"
        illustration={{ src: '/images/illustrations/career-builder-soft.webp', alt: '', width: 960, height: 640 }}
      >
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-medium text-[color:var(--hx-536785)]">
          {['Template profesional', 'Konten sesuai posisi', 'ATS Friendly'].map((label) => (
            <span key={label} className="flex items-center gap-1.5">
              <CheckCircle2Icon className="h-3.5 w-3.5 text-brand-600" />
              {label}
            </span>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Button type="button" onClick={() => setPendingAction({ kind: 'create' })} disabled={creating} className="rounded-xl bg-brand-600 px-5 font-bold shadow-sm hover:bg-brand-700">
            <PlusIcon className="h-4 w-4" />
            {creating ? 'Menyiapkan CV...' : 'Buat CV Baru dengan AI'}
          </Button>
          <Link href="/blog/cara-kerja-cv-builder" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--hx-cbdcf3)] bg-white px-4 text-xs font-semibold text-brand-700 hover:bg-blue-50 sm:text-sm">
            <BookOpenIcon className="h-4 w-4" />
            Pelajari cara kerja
          </Link>
        </div>
      </DashboardHero>

      <section className="mt-5" aria-label="Mulai dari CV lama">
        <div className="grid gap-4 lg:grid-cols-2">
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const dropped = event.dataTransfer.files?.[0]
              if (!dropped) return
              const transfer = new DataTransfer()
              transfer.items.add(dropped)
              importCvFile({ target: { files: transfer.files, value: '' } } as unknown as React.ChangeEvent<HTMLInputElement>)
            }}
            className={`group flex flex-col rounded-[20px] border p-6 transition ${importingCv ? 'border-brand-500 bg-[color:var(--hx-f0f6ff)]' : 'border-[color:var(--hx-e1ecfc)] bg-white hover:border-brand-400 hover:bg-[color:var(--hx-f8fbff)]'}`}
          >
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[color:var(--hx-eaf3ff)] text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white"><FileUpIcon className="h-6 w-6" /></span>
              <div>
                <h3 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Impor CV</h3>
                <p className="mt-1 text-sm leading-6 text-[color:var(--hx-60728f)]">Unggah atau seret PDF CV lama kamu — AI mengubahnya jadi draft yang bisa diedit. Bahasa otomatis mengikuti CV-mu.</p>
              </div>
            </div>
            <div className="mt-5 flex flex-1 flex-col items-start justify-end gap-2">
              <label className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 ${importingCv ? 'pointer-events-none opacity-60' : ''}`}>
                <FileUpIcon className="h-4 w-4" />
                {importingCv ? 'Mengimpor CV...' : 'Pilih File PDF'}
                <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={importCvFile} disabled={importingCv} />
              </label>
              <p className="text-xs text-[color:var(--hx-7184a1)]">Maksimal 10 MB · hingga 3 impor per hari · CV scan tanpa teks tidak bisa dibaca otomatis.</p>
            </div>
          </div>

          {analysisOptions && analysisOptions.length > 0 && (
            <div className={`group flex flex-col rounded-[20px] border p-6 transition hover:border-brand-300 hover:bg-[color:var(--hx-f8fbff)] ${highlightedFromFocus ? 'border-brand-500 bg-[color:var(--hx-f0f6ff)] ring-2 ring-brand-200' : 'border-[color:var(--hx-e1ecfc)] bg-white'}`}>
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[color:var(--hx-eaf3ff)] text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white"><SparklesIcon className="h-6 w-6" /></span>
                <div>
                  <h3 className="text-lg font-extrabold text-[color:var(--hx-091b4a)]">Ambil dari Analisis</h3>
                  <p className="mt-1 text-sm leading-6 text-[color:var(--hx-60728f)]">Draft dari CV yang sudah dianalisis — sekalian membawa target posisi dan deskripsi lowongannya.</p>
                </div>
              </div>
              <div className="mt-5 flex flex-1 flex-col justify-end gap-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={selectedAnalysisId}
                    onChange={(event) => setSelectedAnalysisId(event.target.value)}
                    className={`${selectClass} flex-1`}
                    aria-label="Pilih analisis CV"
                  >
                    {analysisOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.targetRole} · {option.careerLevel} · {formatUpdatedAt(option.createdAt)}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    onClick={createDraftFromAnalysis}
                    disabled={draftingAnalysis || !selectedAnalysisId}
                    className="rounded-xl bg-brand-600 px-5 font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {draftingAnalysis ? 'Menyiapkan draft...' : 'Buat Draft'}
                  </Button>
                </div>
                <p className="text-xs text-[color:var(--hx-7184a1)]">Bahasa draft mengikuti bahasa CV pada analisis terpilih.</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section id="daftar-cv" className="mt-5 scroll-mt-24" aria-label="Daftar CV">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full max-w-xl">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--hx-7b8da8)]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full rounded-xl border border-[color:var(--hx-d5e1f1)] bg-white pl-11 pr-4 text-sm text-[color:var(--hx-233657)] outline-none placeholder:text-[color:var(--hx-91a0b5)] focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="Cari nama CV atau posisi..." />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select value={template} onChange={(event) => setTemplate(event.target.value as 'all' | ResumeTemplateKey)} className={selectClass} aria-label="Filter template">
              <option value="all">Semua Template</option>
              {Object.entries(templateLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} className={selectClass} aria-label="Urutkan CV">
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="name">Nama A–Z</option>
            </select>
            <div className="flex rounded-xl border border-[color:var(--hx-d5e1f1)] bg-white p-1">
              <button type="button" onClick={() => setView('grid')} className={cn('rounded-lg p-2', view === 'grid' ? 'bg-brand-600 text-white' : 'text-[color:var(--hx-60728f)] hover:bg-[color:var(--hx-f2f6fc)]')} aria-label="Tampilan grid"><Grid2X2Icon className="h-4 w-4" /></button>
              <button type="button" onClick={() => setView('list')} className={cn('rounded-lg p-2', view === 'list' ? 'bg-brand-600 text-white' : 'text-[color:var(--hx-60728f)] hover:bg-[color:var(--hx-f2f6fc)]')} aria-label="Tampilan daftar"><ListIcon className="h-4 w-4" /></button>
            </div>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[color:var(--hx-b9ccea)] bg-white px-6 py-14 text-center">
            <span className="icon-tile mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[color:var(--hx-edf4ff)] text-brand-600"><FilePlus2Icon className="icon-art h-8 w-8" /></span>
            <h2 className="mt-4 text-lg font-bold text-[color:var(--hx-091b4a)]">Belum ada CV</h2>
            <p className="mt-1 text-sm text-[color:var(--hx-607ca7)]">Buat CV pertamamu dan simpan beberapa versi untuk kebutuhan yang berbeda.</p>
            <Button type="button" onClick={() => setPendingAction({ kind: 'create' })} disabled={creating} className="mt-5 rounded-xl"><PlusIcon className="h-4 w-4" />Buat CV Baru</Button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white px-6 py-12 text-center">
            <SearchIcon className="mx-auto h-8 w-8 text-[color:var(--hx-9aabc1)]" />
            <p className="mt-3 font-semibold text-[color:var(--hx-233657)]">CV tidak ditemukan</p>
            <p className="mt-1 text-sm text-[color:var(--hx-607ca7)]">Coba ubah kata pencarian atau filter template.</p>
          </div>
        ) : (
          <div className={cn('mt-5 grid gap-4', view === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
            {visibleItems.map((item) => (
              <article key={item.id} className={cn('rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-3 shadow-[0_4px_18px_rgba(35,90,165,.04)] transition hover:-translate-y-0.5 hover:shadow-md', view === 'list' && 'grid items-center gap-4 sm:grid-cols-[220px_1fr_auto]')}>
                <ResumeThumbnail item={item} />
                <div className={cn('px-1 pb-1', view === 'grid' && 'pt-3')}>
                  <h2 className="truncate text-sm font-extrabold text-[color:var(--hx-091b4a)]">{item.title}</h2>
                  <p className="mt-1 truncate text-xs text-[color:var(--hx-607ca7)]">{item.targetRole || 'Target posisi belum diisi'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-md px-2 py-1 text-[10px] font-semibold', templateBadge[item.templateKey])}>Template {templateLabels[item.templateKey]}</span>
                    <span className="text-[10px] text-[color:var(--hx-8593a8)]">Diperbarui {formatUpdatedAt(item.updatedAt)}</span>
                  </div>
                  {item.completion < 100 && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[color:var(--hx-edf2f8)]"><div className="h-full rounded-full bg-brand-600" style={{ width: `${item.completion}%` }} /></div>}
                </div>
                <div className={cn('grid grid-cols-3 gap-2 border-t border-[color:var(--hx-e8eef6)] pt-3', view === 'list' && 'border-l border-t-0 pl-4 pt-0')}>
                  <Link href={`/dashboard/buat-cv/${item.id}?view=preview`} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[color:var(--hx-d7e3f2)] px-2 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"><EyeIcon className="h-3.5 w-3.5" />Lihat</Link>
                  <Link href={`/dashboard/buat-cv/${item.id}`} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[color:var(--hx-d7e3f2)] px-2 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"><PencilIcon className="h-3.5 w-3.5" />Edit</Link>
                  <Link href={`/dashboard/buat-cv/${item.id}?print=1`} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[color:var(--hx-d7e3f2)] px-2 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"><DownloadIcon className="h-3.5 w-3.5" />Unduh</Link>
                  <button type="button" onClick={() => setPendingAction({ kind: 'delete', item })} className="col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[color:var(--hx-8796ab)] hover:bg-red-50 hover:text-red-600"><Trash2Icon className="h-3.5 w-3.5" />Hapus CV</button>
                </div>
              </article>
            ))}

            {view === 'grid' && (
              <button type="button" onClick={() => setPendingAction({ kind: 'create' })} disabled={creating} className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-[color:var(--hx-a9c3e9)] bg-white p-6 text-center hover:border-brand-500 hover:bg-brand-50/40">
                <span className="icon-tile flex h-16 w-16 items-center justify-center rounded-full bg-[color:var(--hx-edf4ff)] text-brand-600"><PlusIcon className="icon-art h-8 w-8" /></span>
                <span className="mt-4 font-bold text-[color:var(--hx-091b4a)]">Buat CV Baru</span>
                <span className="mt-2 max-w-52 text-xs leading-5 text-[color:var(--hx-607ca7)]">Buat CV profesional dengan AI dan pilih template yang sesuai.</span>
              </button>
            )}
          </div>
        )}
      </section>

      <aside className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-gradient-to-r from-[color:var(--hx-eff6ff)] to-[color:var(--hx-f8fbff)] px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3"><FileTextIcon className="h-7 w-7 text-brand-600" /><div><p className="text-sm font-bold text-[color:var(--hx-091b4a)]">Simpan beberapa versi CV untuk peluang yang berbeda</p><p className="mt-0.5 text-xs text-[color:var(--hx-607ca7)]">Sesuaikan target posisi dan isi setiap CV agar lebih relevan bagi rekruter.</p></div></div>
        <Link href="/dashboard/analisis-baru" className="shrink-0 text-xs font-semibold text-brand-700 hover:underline">Pelajari melalui Analisis CV</Link>
      </aside>

      <ConfirmationDialog
        open={pendingAction !== null}
        title={pendingAction?.kind === 'delete' ? 'Hapus CV ini?' : 'Buat CV baru?'}
        description={pendingAction?.kind === 'delete'
          ? `CV “${pendingAction.item.title}” akan dihapus dari daftar. Hasil Analisis CV yang sudah ada tetap tersimpan.`
          : 'CV baru akan dibuat menggunakan template Profesional. Kamu bisa mengganti template dan melengkapi isinya di editor.'}
        confirmLabel={pendingAction?.kind === 'delete' ? 'Ya, hapus CV' : 'Buat CV baru'}
        variant={pendingAction?.kind === 'delete' ? 'danger' : 'info'}
        busy={creating}
        onCancel={() => { if (!creating) setPendingAction(null) }}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
