'use client'

import * as React from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { Sparkles } from '@/components/ui/theme-icons'

import { Button } from '@/components/ui/button'
import type { CourseBrief, CourseOutline } from '../ai/schemas'
import type { AdminLearningCategory, AdminLearningCourse } from './LearningAdminPanel'

type WizardStep = 'brief' | 'outline' | 'writing'
type ModuleProgressStatus = 'waiting' | 'writing' | 'done' | 'failed'

interface CreatedModuleItem {
  id: string
  title: string
  status: ModuleProgressStatus
  progressText?: string
  error?: string
}

interface AiCourseWizardModalProps {
  open: boolean
  categories: AdminLearningCategory[]
  onClose: () => void
  onCourseCreated: (course: AdminLearningCourse) => void
  onCourseUpdated: (course: AdminLearningCourse) => void
  onOpenEditor: (course: AdminLearningCourse) => void
}

const DEFAULT_BRIEF: CourseBrief = {
  topic: '',
  targetAudience: 'Fresh graduate dan pencari kerja pemula',
  level: 'pemula',
  moduleCount: 3,
  lessonsPerModule: 3,
  includeQuiz: true,
  includeImageSuggestions: true,
  notes: '',
}

const fieldClass = 'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-heading outline-none focus:border-brand-500'

export function AiCourseWizardModal({
  open,
  categories,
  onClose,
  onCourseCreated,
  onCourseUpdated,
  onOpenEditor,
}: AiCourseWizardModalProps) {
  const [step, setStep] = React.useState<WizardStep>('brief')
  const [brief, setBrief] = React.useState<CourseBrief>(DEFAULT_BRIEF)
  const [categoryId, setCategoryId] = React.useState<string | null>(null)
  const [outline, setOutline] = React.useState<CourseOutline | null>(null)
  const [outlineModel, setOutlineModel] = React.useState<string | undefined>(undefined)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const [createdCourse, setCreatedCourse] = React.useState<AdminLearningCourse | null>(null)
  const [moduleStatuses, setModuleStatuses] = React.useState<CreatedModuleItem[]>([])
  const [writingAll, setWritingAll] = React.useState(false)

  const abortRef = React.useRef(false)
  const latestCourseRef = React.useRef<AdminLearningCourse | null>(null)
  const briefRef = React.useRef<CourseBrief>(DEFAULT_BRIEF)

  React.useEffect(() => {
    briefRef.current = brief
  }, [brief])

  React.useEffect(() => {
    if (!open) {
      abortRef.current = true
    } else {
      abortRef.current = false
    }
  }, [open])

  if (!open) return null

  function resetWizard() {
    abortRef.current = true
    setStep('brief')
    setBrief(DEFAULT_BRIEF)
    setCategoryId(null)
    setOutline(null)
    setOutlineModel(undefined)
    setBusy(false)
    setError(null)
    setCreatedCourse(null)
    latestCourseRef.current = null
    setModuleStatuses([])
    setWritingAll(false)
  }

  function handleClose() {
    abortRef.current = true
    if (createdCourse) {
      resetWizard()
    }
    onClose()
  }

  async function requestOutline() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/learning/ai/outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brief),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error ?? 'Kerangka kelas gagal dibuat.')
      }
      setOutline(payload.outline)
      setOutlineModel(payload.model)
      setStep('outline')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kerangka kelas gagal dibuat.')
    } finally {
      setBusy(false)
    }
  }

  async function writeSingleModule(
    courseId: string,
    moduleId: string,
    currentBrief: CourseBrief,
    options?: { overwrite?: boolean },
  ): Promise<boolean> {
    const course = latestCourseRef.current ?? createdCourse
    const targetModule = course?.content.modules.find((m) => m.id === moduleId)
    const lessonCount = targetModule?.lessons.length ?? currentBrief.lessonsPerModule
    const overwrite = options?.overwrite ?? false

    const updateStatus = (patch: Partial<CreatedModuleItem>) => {
      setModuleStatuses((items) => items.map((item) =>
        item.id === moduleId ? { ...item, ...patch } : item,
      ))
    }

    updateStatus({ status: 'writing', progressText: 'Memulai penulisan...', error: undefined })

    try {
      for (let lIdx = 0; lIdx < lessonCount; lIdx += 1) {
        if (abortRef.current) return false

        updateStatus({
          status: 'writing',
          progressText: `Menulis materi ${lIdx + 1}/${lessonCount}...`,
          error: undefined,
        })

        const res = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${moduleId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief: currentBrief,
            overwrite,
            step: { type: 'lesson', lessonIndex: lIdx },
          }),
        })
        const payload = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(payload.error ?? `Materi ${lIdx + 1} gagal ditulis.`)
        }

        if (latestCourseRef.current && payload.content) {
          const updatedCourse: AdminLearningCourse = {
            ...latestCourseRef.current,
            content: payload.content,
          }
          latestCourseRef.current = updatedCourse
          setCreatedCourse(updatedCourse)
          onCourseUpdated(updatedCourse)
        }
      }

      if (currentBrief.includeQuiz) {
        if (abortRef.current) return false

        updateStatus({
          status: 'writing',
          progressText: 'Menyusun kuis evaluasi...',
          error: undefined,
        })

        const res = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${moduleId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brief: currentBrief,
            overwrite,
            step: { type: 'quiz' },
          }),
        })
        const payload = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(payload.error ?? 'Kuis modul gagal dibuat.')
        }

        if (latestCourseRef.current && payload.content) {
          const updatedCourse: AdminLearningCourse = {
            ...latestCourseRef.current,
            content: payload.content,
          }
          latestCourseRef.current = updatedCourse
          setCreatedCourse(updatedCourse)
          onCourseUpdated(updatedCourse)
        }
      }

      updateStatus({ status: 'done', progressText: undefined, error: undefined })
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Modul gagal ditulis.'
      if (latestCourseRef.current?.content.generation) {
        const nextGen = {
          ...latestCourseRef.current.content.generation,
          modules: {
            ...latestCourseRef.current.content.generation.modules,
            [moduleId]: 'failed' as const,
          },
        }
        const updatedCourse: AdminLearningCourse = {
          ...latestCourseRef.current,
          content: { ...latestCourseRef.current.content, generation: nextGen },
        }
        latestCourseRef.current = updatedCourse
        setCreatedCourse(updatedCourse)
        onCourseUpdated(updatedCourse)
      }

      updateStatus({ status: 'failed', progressText: undefined, error: message })
      return false
    }
  }

  async function saveDraftAndWriteModules() {
    if (!outline) return
    setBusy(true)
    setError(null)

    try {
      const response = await fetch('/api/admin/learning/ai/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief,
          categoryId,
          outline,
          outlineModel,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error ?? 'Draf kelas gagal dibuat.')
      }

      const courseRecord: AdminLearningCourse = {
        ...payload.course,
        content: payload.content,
      }
      latestCourseRef.current = courseRecord
      setCreatedCourse(courseRecord)
      onCourseCreated(courseRecord)

      const initialItems: CreatedModuleItem[] = courseRecord.content.modules.map((mod) => ({
        id: mod.id,
        title: mod.title,
        status: 'waiting',
      }))
      setModuleStatuses(initialItems)
      setStep('writing')
      setBusy(false)
      setWritingAll(true)

      const activeBrief = briefRef.current
      for (const item of initialItems) {
        if (abortRef.current) break
        await writeSingleModule(courseRecord.id, item.id, activeBrief)
      }
      setWritingAll(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draf kelas gagal dibuat.')
      setBusy(false)
      setWritingAll(false)
    }
  }

  function updateOutlineField(patch: Partial<CourseOutline>) {
    setOutline((current) => (current ? { ...current, ...patch } : current))
  }

  function updateOutlineModule(moduleIdx: number, patch: Partial<CourseOutline['modules'][number]>) {
    setOutline((current) => {
      if (!current) return current
      const modules = current.modules.map((mod, idx) => (idx === moduleIdx ? { ...mod, ...patch } : mod))
      return { ...current, modules }
    })
  }

  function addOutlineModule() {
    setOutline((current) => {
      if (!current || current.modules.length >= 30) return current
      return {
        ...current,
        modules: [
          ...current.modules,
          {
            title: `Modul ${current.modules.length + 1}`,
            description: '',
            lessons: [{ title: 'Materi pengantar' }],
          },
        ],
      }
    })
  }

  function removeOutlineModule(moduleIdx: number) {
    setOutline((current) => {
      if (!current || current.modules.length <= 1) return current
      return {
        ...current,
        modules: current.modules.filter((_, idx) => idx !== moduleIdx),
      }
    })
  }

  function updateOutlineLessonTitle(moduleIdx: number, lessonIdx: number, title: string) {
    setOutline((current) => {
      if (!current) return current
      const modules = current.modules.map((mod, idx) => {
        if (idx !== moduleIdx) return mod
        const lessons = mod.lessons.map((lesson, lIdx) => (lIdx === lessonIdx ? { title } : lesson))
        return { ...mod, lessons }
      })
      return { ...current, modules }
    })
  }

  function addOutlineLesson(moduleIdx: number) {
    setOutline((current) => {
      if (!current) return current
      const modules = current.modules.map((mod, idx) => {
        if (idx !== moduleIdx || mod.lessons.length >= 50) return mod
        return {
          ...mod,
          lessons: [...mod.lessons, { title: `Materi ${mod.lessons.length + 1}` }],
        }
      })
      return { ...current, modules }
    })
  }

  function removeOutlineLesson(moduleIdx: number, lessonIdx: number) {
    setOutline((current) => {
      if (!current) return current
      const modules = current.modules.map((mod, idx) => {
        if (idx !== moduleIdx || mod.lessons.length <= 1) return mod
        return {
          ...mod,
          lessons: mod.lessons.filter((_, lIdx) => lIdx !== lessonIdx),
        }
      })
      return { ...current, modules }
    })
  }

  function openCreatedCourseInEditor() {
    const target = latestCourseRef.current ?? createdCourse
    if (!target) return
    abortRef.current = true
    setWritingAll(false)
    resetWizard()
    onOpenEditor(target)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-heading/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-wizard-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 id="ai-wizard-title" className="text-lg font-bold text-heading">Buat Kelas dengan AI</h2>
              <p className="text-xs text-muted">
                {step === 'brief'
                  ? 'Langkah 1 dari 3 · Brief materi'
                  : step === 'outline'
                    ? 'Langkah 2 dari 3 · Tinjau & edit kerangka'
                    : 'Langkah 3 dari 3 · Penulisan isi per modul'}
              </p>
            </div>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={handleClose} aria-label="Tutup wizard AI">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {step === 'brief' && (
            <div className="space-y-4">
              <label className="block text-sm font-semibold text-heading">
                Topik kelas
                <input
                  className={fieldClass}
                  value={brief.topic}
                  maxLength={200}
                  onChange={(event) => setBrief({ ...brief, topic: event.target.value })}
                  placeholder="Contoh: Persiapan Wawancara Kerja Fresh Graduate"
                />
              </label>

              <label className="block text-sm font-semibold text-heading">
                Target peserta
                <input
                  className={fieldClass}
                  value={brief.targetAudience}
                  maxLength={200}
                  onChange={(event) => setBrief({ ...brief, targetAudience: event.target.value })}
                  placeholder="Contoh: Mahasiswa tingkat akhir dan lulusan baru"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm font-semibold text-heading">
                  Tingkat
                  <select
                    className={fieldClass}
                    value={brief.level}
                    onChange={(event) => setBrief({ ...brief, level: event.target.value as 'pemula' | 'menengah' })}
                  >
                    <option value="pemula">Pemula</option>
                    <option value="menengah">Menengah</option>
                  </select>
                </label>

                <label className="block text-sm font-semibold text-heading">
                  Jumlah modul (2–8)
                  <input
                    type="number"
                    min={2}
                    max={8}
                    className={fieldClass}
                    value={brief.moduleCount}
                    onChange={(event) => setBrief({
                      ...brief,
                      moduleCount: Math.max(2, Math.min(8, Number(event.target.value) || 2)),
                    })}
                  />
                </label>

                <label className="block text-sm font-semibold text-heading">
                  Materi per modul (2–5)
                  <input
                    type="number"
                    min={2}
                    max={5}
                    className={fieldClass}
                    value={brief.lessonsPerModule}
                    onChange={(event) => setBrief({
                      ...brief,
                      lessonsPerModule: Math.max(2, Math.min(5, Number(event.target.value) || 2)),
                    })}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-heading">
                <input
                  type="checkbox"
                  checked={brief.includeQuiz}
                  onChange={(event) => setBrief({ ...brief, includeQuiz: event.target.checked })}
                  className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                />
                Sertakan kuis latihan di setiap modul
              </label>

              <label className="flex items-center gap-2.5 text-sm font-semibold text-heading">
                <input
                  type="checkbox"
                  checked={brief.includeImageSuggestions !== false}
                  onChange={(event) => setBrief({ ...brief, includeImageSuggestions: event.target.checked })}
                  className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                />
                Sertakan saran penempatan gambar/diagram di materi
              </label>

              <label className="block text-sm font-semibold text-heading">
                Catatan tambahan (opsional)
                <textarea
                  rows={3}
                  maxLength={1000}
                  className={fieldClass}
                  value={brief.notes}
                  onChange={(event) => setBrief({ ...brief, notes: event.target.value })}
                  placeholder="Contoh: Fokus pada studi kasus industri teknologi Indonesia dan pertanyaan HR umum."
                />
                <span className="mt-1 block text-xs font-normal text-muted">
                  {(brief.notes ?? '').length}/1000 karakter. AI akan selalu membuat draf dan perlu ditinjau sebelum terbit.
                </span>
              </label>
            </div>
          )}

          {step === 'outline' && outline && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-heading">
                  Judul kelas
                  <input
                    className={fieldClass}
                    maxLength={160}
                    value={outline.title}
                    onChange={(event) => updateOutlineField({ title: event.target.value })}
                  />
                </label>

                <label className="block text-sm font-semibold text-heading">
                  Alamat kelas (slug)
                  <input
                    className={fieldClass}
                    maxLength={100}
                    value={outline.slug}
                    onChange={(event) => updateOutlineField({
                      slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                    })}
                  />
                </label>
              </div>

              <label className="block text-sm font-semibold text-heading">
                Kategori kelas (opsional)
                <select
                  className={fieldClass}
                  value={categoryId ?? ''}
                  onChange={(event) => setCategoryId(event.target.value || null)}
                >
                  <option value="">Tanpa kategori (atur di editor)</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-semibold text-heading">
                Ringkasan kelas
                <textarea
                  rows={2}
                  maxLength={1200}
                  className={fieldClass}
                  value={outline.summary}
                  onChange={(event) => updateOutlineField({ summary: event.target.value })}
                />
              </label>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-heading">Struktur modul ({outline.modules.length})</h3>
                  <Button type="button" variant="secondary" size="sm" onClick={addOutlineModule}>
                    <Plus className="h-3.5 w-3.5" />
                    Tambah modul
                  </Button>
                </div>

                {outline.modules.map((mod, modIdx) => (
                  <div key={modIdx} className="rounded-xl border border-line bg-surface p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
                        Modul {modIdx + 1}
                      </span>
                      {outline.modules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeOutlineModule(modIdx)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus modul
                        </button>
                      )}
                    </div>

                    <input
                      className={fieldClass}
                      value={mod.title}
                      maxLength={160}
                      aria-label={`Judul modul ${modIdx + 1}`}
                      onChange={(event) => updateOutlineModule(modIdx, { title: event.target.value })}
                    />

                    <textarea
                      rows={2}
                      maxLength={600}
                      className={fieldClass}
                      value={mod.description}
                      placeholder="Deskripsi singkat modul"
                      aria-label={`Deskripsi modul ${modIdx + 1}`}
                      onChange={(event) => updateOutlineModule(modIdx, { description: event.target.value })}
                    />

                    <div className="space-y-2 border-t border-line pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted">Daftar materi</span>
                        <button
                          type="button"
                          onClick={() => addOutlineLesson(modIdx)}
                          className="text-xs font-semibold text-brand-700 hover:underline"
                        >
                          + Tambah materi
                        </button>
                      </div>

                      {mod.lessons.map((lesson, lessonIdx) => (
                        <div key={lessonIdx} className="flex items-center gap-2">
                          <input
                            className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-heading outline-none focus:border-brand-500"
                            value={lesson.title}
                            maxLength={160}
                            aria-label={`Judul materi ${lessonIdx + 1} modul ${modIdx + 1}`}
                            onChange={(event) => updateOutlineLessonTitle(modIdx, lessonIdx, event.target.value)}
                          />
                          {mod.lessons.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label="Hapus materi"
                              onClick={() => removeOutlineLesson(modIdx, lessonIdx)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 'writing' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
                Draf kelas sudah tersimpan aman. Setiap modul ditulis satu per satu; kamu bisa membuka editor kapan saja dan melanjutkan modul kosong nanti.
              </div>

              <div className="space-y-2.5">
                {moduleStatuses.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-heading">
                        {idx + 1}. {item.title}
                      </p>
                      {item.error && (
                        <p className="mt-1 text-xs text-red-600">{item.error}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {item.status === 'waiting' && (
                        <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted">
                          Menunggu
                        </span>
                      )}
                      {item.status === 'writing' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {item.progressText || 'Menulis'}
                        </span>
                      )}
                      {item.status === 'done' && (
                        <>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Selesai
                          </span>
                          {createdCourse && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={writingAll}
                              onClick={() => {
                                if (window.confirm('Tulis ulang modul ini dengan AI? Konten materi dan kuis pada modul ini akan ditimpa.')) {
                                  void writeSingleModule(createdCourse.id, item.id, briefRef.current, { overwrite: true })
                                }
                              }}
                              className="text-xs text-muted hover:text-brand-700"
                              title="Generate ulang modul ini dengan AI"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Tulis ulang
                            </Button>
                          )}
                        </>
                      )}
                      {item.status === 'failed' && (
                        <>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Gagal
                          </span>
                          {createdCourse && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={writingAll}
                              onClick={() => {
                                void writeSingleModule(createdCourse.id, item.id, briefRef.current, { overwrite: true })
                              }}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Ulangi
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
          {step === 'brief' && (
            <>
              <Button type="button" variant="outline" onClick={handleClose} disabled={busy}>
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={requestOutline}
                disabled={busy || brief.topic.trim().length < 3 || brief.targetAudience.trim().length < 3}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? 'Menyusun kerangka...' : 'Buat kerangka'}
              </Button>
            </>
          )}

          {step === 'outline' && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setStep('brief')} disabled={busy}>
                  Ubah brief
                </Button>
                <Button type="button" variant="secondary" onClick={requestOutline} disabled={busy}>
                  <RefreshCw className="h-4 w-4" />
                  Buat ulang kerangka
                </Button>
              </div>
              <Button type="button" variant="primary" onClick={saveDraftAndWriteModules} disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? 'Menyimpan draft...' : 'Simpan draft & tulis isi'}
              </Button>
            </>
          )}

          {step === 'writing' && (
            <>
              <Button type="button" variant="outline" onClick={handleClose}>
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={openCreatedCourseInEditor}
                disabled={!createdCourse}
              >
                Buka di editor
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
