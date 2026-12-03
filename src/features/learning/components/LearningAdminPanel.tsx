'use client'

import Image from 'next/image'
import * as React from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  HelpCircle,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Video,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpen, Sparkles } from '@/components/ui/theme-icons'

import { Button } from '@/components/ui/button'
import type {
  LearningBlock,
  LearningContent,
  LearningLesson,
  LearningLessonBrief,
  LearningLessonLength,
  LearningQuestion,
  LearningReviewStatus,
} from '../types'
import {
  countNeedsCheckMarkers,
  getPublicationIssues,
  parseYouTubeId,
  resolveEffectiveLessonStatus,
  resolveEffectiveQuizStatus,
} from '../validation'
import { AiCourseWizardModal } from './AiCourseWizardModal'
import { LearningFormattedText } from './LearningFormattedText'

export type AdminLearningCategory = { id: string; slug: string; name: string }
export type AdminLearningCourse = {
  id: string
  slug: string
  title: string
  summary: string
  categoryId: string | null
  targetAudience?: string
  level?: 'pemula' | 'menengah'
  styleNotes?: string
  status: 'draft' | 'published' | 'archived'
  content: LearningContent
  versionNumber: number
  hasDraft: boolean
  participants: number
}
type Draft = Omit<AdminLearningCourse, 'id'> & { id: string | null }
const uuid = () => crypto.randomUUID()
const defaultLessonBrief = (): LearningLessonBrief => ({
  objective: '',
  keyPoints: [''],
  references: '',
  length: 'sedang',
})
const freshManual = (): Draft => {
  const firstModuleId = uuid()
  return {
    id: null,
    slug: '',
    title: '',
    summary: '',
    categoryId: null,
    targetAudience: '',
    level: 'pemula',
    styleNotes: '',
    status: 'draft',
    content: {
      modules: [
        {
          id: firstModuleId,
          title: 'Modul 1',
          description: '',
          quizEnabled: true,
          quizQuestionCount: 5,
          lessons: [
            {
              id: uuid(),
              title: 'Materi 1',
              brief: defaultLessonBrief(),
              status: 'empty',
              blocks: [],
            },
          ],
          quiz: null,
        },
      ],
      generation: {
        source: 'manual',
        outlineModel: 'manual',
        contentModel: 'default',
        createdAt: new Date().toISOString(),
        modules: { [firstModuleId]: 'pending' },
      },
    },
    versionNumber: 1,
    hasDraft: true,
    participants: 0,
  }
}

const STATUS_BADGE: Record<LearningReviewStatus, { label: string; dot: string; badge: string }> = {
  empty: { label: 'Kosong', dot: 'bg-slate-300', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  ai_draft: { label: 'Hasil AI', dot: 'bg-amber-400', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  manual_draft: { label: 'Draf manual', dot: 'bg-amber-400', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  needs_review: { label: 'Perlu review', dot: 'bg-orange-500', badge: 'bg-orange-50 text-orange-800 border-orange-200' },
  reviewed: { label: 'Direview', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
}
const inputClass = 'w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-2.5 text-sm text-[color:var(--hx-20375c)] outline-none focus:border-brand-500'
const secondary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-4 text-sm font-semibold text-brand-700 hover:bg-[color:var(--hx-f4f8ff)] disabled:opacity-50'
const primary = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50'

function LessonBlockPreview({ block }: { block: LearningBlock }) {
  if (block.type === 'heading') return <h3 className="mt-6 text-xl font-bold text-[color:var(--hx-091b4a)]"><LearningFormattedText text={block.text} inlineOnly /></h3>
  if (block.type === 'paragraph') return <div className="mt-4 text-[15px] leading-8 text-[color:var(--hx-34496c)]"><LearningFormattedText text={block.text} /></div>
  if (block.type === 'callout') return <div className="mt-5 rounded-xl border border-[color:var(--hx-c9eee3)] bg-[color:var(--hx-f0fbf7)] px-5 py-4 text-sm leading-7 text-[color:var(--hx-156c58)]"><LearningFormattedText text={block.text} /></div>
  if (block.type === 'image') return <figure className="mx-auto my-6 max-w-[820px] text-center">{block.imageId ? <Image src={`/api/learning/images/${block.imageId}`} alt={block.alt} width={1200} height={760} unoptimized className="mx-auto h-auto max-h-[600px] w-auto max-w-full rounded-xl border border-[color:var(--hx-e0e8f3)] object-contain" /> : <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-5 text-left text-sm text-amber-900"><span className="flex items-center gap-1.5 font-bold text-amber-800 mb-1"><Sparkles className="h-3.5 w-3.5" />Slot Saran Visual AI</span><p>{block.alt || 'Gambar belum diunggah'}</p>{block.caption && <span className="block mt-1 text-xs text-amber-700">{block.caption}</span>}</div>}{block.caption && block.imageId && <figcaption className="mt-2 text-xs text-[color:var(--hx-71819a)]">{block.caption}</figcaption>}</figure>
  return <figure className="mx-auto my-6 max-w-[820px] text-center">{block.videoId ? <div className="aspect-video overflow-hidden rounded-xl bg-[color:var(--hx-0d1f40)]"><iframe title={block.caption || 'Video'} src={`https://www.youtube-nocookie.com/embed/${block.videoId}`} className="h-full w-full" allowFullScreen loading="lazy" /></div> : <div className="rounded-xl bg-[color:var(--hx-f1f5fb)] p-8 text-center text-sm text-[color:var(--hx-7890ae)]">Tautan YouTube belum diisi</div>}{block.caption && <figcaption className="mt-2 text-xs text-[color:var(--hx-71819a)]">{block.caption}</figcaption>}</figure>
}

function InsertBlockButtons({ onInsert, compact = false }: { onInsert: (type: LearningBlock['type']) => void; compact?: boolean }) {
  return <div className={`flex flex-wrap gap-2 ${compact ? 'mt-3 border-t border-[color:var(--hx-e5ebf4)] pt-3' : 'border-t border-[color:var(--hx-e5ebf4)] pt-4'}`}>
    <span className="w-full text-xs font-semibold text-[color:var(--hx-7186a3)]">{compact ? 'Tambah setelah bagian ini' : 'Tambah isi materi'}</span>
    <button className={secondary} type="button" onClick={() => onInsert('paragraph')}><Plus className="h-4 w-4" />Teks</button>
    <button className={secondary} type="button" onClick={() => onInsert('heading')}>Judul</button>
    <button className={secondary} type="button" onClick={() => onInsert('image')}><ImagePlus className="h-4 w-4" />Gambar</button>
    <button className={secondary} type="button" onClick={() => onInsert('youtube')}><Video className="h-4 w-4" />Video YouTube</button>
    <button className={secondary} type="button" onClick={() => onInsert('callout')}>Catatan</button>
  </div>
}

export function LearningAdminPanel({ initialCourses, initialCategories }: { initialCourses: AdminLearningCourse[]; initialCategories: AdminLearningCategory[] }) {
  const [courses, setCourses] = React.useState(initialCourses)
  const [categories, setCategories] = React.useState(initialCategories)
  const [categoryName, setCategoryName] = React.useState('')
  const [categoryBusy, setCategoryBusy] = React.useState(false)
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [moduleIndex, setModuleIndex] = React.useState(0)
  const [lessonIndex, setLessonIndex] = React.useState(0)
  const [preview, setPreview] = React.useState(false)
  const [previewTarget, setPreviewTarget] = React.useState<'lesson' | 'quiz'>('lesson')
  const [quizTestAnswers, setQuizTestAnswers] = React.useState<Record<string, number>>({})
  const [quizChecked, setQuizChecked] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [aiWizardOpen, setAiWizardOpen] = React.useState(false)
  const [writingModuleId, setWritingModuleId] = React.useState<string | null>(null)
  const [writingStatusText, setWritingStatusText] = React.useState<string | null>(null)
  const [writingLessonKey, setWritingLessonKey] = React.useState<string | null>(null)
  const [writingQuizModuleId, setWritingQuizModuleId] = React.useState<string | null>(null)
  const [writingBulkText, setWritingBulkText] = React.useState<string | null>(null)
  const [message, setMessage] = React.useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [uploadingBlock, setUploadingBlock] = React.useState<string | null>(null)
  const fileInputs = React.useRef<Record<string, HTMLInputElement | null>>({})
  const module = draft?.content.modules[moduleIndex]
  const lesson = module?.lessons[lessonIndex]
  const moduleGenerationStatus = module ? draft?.content.generation?.modules?.[module.id] : undefined

  const previewActivities = React.useMemo(() => {
    if (!draft) return []
    const list: Array<{ moduleIndex: number; lessonIndex?: number; target: 'lesson' | 'quiz'; title: string }> = []
    draft.content.modules.forEach((mod, mIdx) => {
      mod.lessons.forEach((les, lIdx) => {
        list.push({ moduleIndex: mIdx, lessonIndex: lIdx, target: 'lesson', title: les.title })
      })
      if (mod.quiz) {
        list.push({ moduleIndex: mIdx, target: 'quiz', title: `Kuis: ${mod.quiz.title}` })
      }
    })
    return list
  }, [draft])

  const currentActivityIndex = previewActivities.findIndex((a) =>
    a.moduleIndex === moduleIndex &&
    (a.target === 'quiz' ? previewTarget === 'quiz' : previewTarget === 'lesson' && a.lessonIndex === lessonIndex)
  )
  const prevActivity = currentActivityIndex > 0 ? previewActivities[currentActivityIndex - 1] : null
  const nextActivity = currentActivityIndex !== -1 && currentActivityIndex < previewActivities.length - 1 ? previewActivities[currentActivityIndex + 1] : null

  const emptyImageSlotCount = React.useMemo(() => {
    if (!draft) return 0
    return draft.content.modules.reduce((sum, mod) =>
      sum + mod.lessons.reduce((lSum, l) =>
        lSum + l.blocks.filter((b) => b.type === 'image' && !b.imageId).length, 0), 0)
  }, [draft])

  function clearEmptyImageSlots() {
    if (!window.confirm(`Hapus ${emptyImageSlotCount} slot gambar kosong dari draf kelas ini?`)) return
    mutate((content) => {
      for (const mod of content.modules) {
        for (const les of mod.lessons) {
          les.blocks = les.blocks.filter((b) => !(b.type === 'image' && !b.imageId))
        }
      }
    })
    setMessage({ kind: 'ok', text: `${emptyImageSlotCount} slot gambar kosong telah dihapus.` })
  }

  function choose(course: AdminLearningCourse) { setDraft(structuredClone(course)); setModuleIndex(0); setLessonIndex(0); setPreview(false); setPreviewTarget('lesson'); setQuizTestAnswers({}); setQuizChecked(false); setMessage(null) }
  async function addCategory() {
    if (!categoryName.trim()) return
    setCategoryBusy(true); setMessage(null)
    try {
      const response = await fetch('/api/admin/learning/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: categoryName }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'Kategori gagal dibuat.')
      setCategories((current) => [...current, body.category].sort((a, b) => a.name.localeCompare(b.name, 'id')))
      setCategoryName('')
      setMessage({ kind: 'ok', text: 'Kategori baru ditambahkan.' })
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Kategori gagal dibuat.' }) }
    finally { setCategoryBusy(false) }
  }
  function mutate(fn: (content: LearningContent) => void) { setDraft((current) => { if (!current) return current; const content = structuredClone(current.content); fn(content); return { ...current, content } }) }
  function markLessonEdited(mod: LearningContent['modules'][number], les: LearningLesson) {
    if (les.blocks.length === 0) {
      les.status = 'empty'
    } else if (les.status === 'reviewed') {
      les.status = 'needs_review'
      if (mod.quiz && mod.quiz.status === 'reviewed') {
        mod.quiz.status = 'needs_review'
      }
    } else if (!les.status || les.status === 'empty') {
      les.status = 'manual_draft'
    }
  }
  function markQuizEdited(mod: LearningContent['modules'][number]) {
    if (!mod.quiz) return
    if (mod.quiz.questions.length === 0) {
      mod.quiz.status = 'empty'
    } else if (mod.quiz.status === 'reviewed') {
      mod.quiz.status = 'needs_review'
    } else if (!mod.quiz.status || mod.quiz.status === 'empty') {
      mod.quiz.status = 'manual_draft'
    }
  }
  function patchBlock(blockIndex: number, block: LearningBlock) {
    mutate((content) => {
      const mod = content.modules[moduleIndex]
      const les = mod.lessons[lessonIndex]
      les.blocks[blockIndex] = block
      markLessonEdited(mod, les)
    })
  }
  function addModule() {
    const id = uuid()
    mutate((content) => content.modules.push({
      id,
      title: `Modul ${content.modules.length + 1}`,
      description: '',
      quizEnabled: true,
      quizQuestionCount: 5,
      lessons: [{ id: uuid(), title: 'Materi 1', brief: defaultLessonBrief(), status: 'empty', blocks: [] }],
      quiz: null,
    }))
    setModuleIndex(draft?.content.modules.length ?? 0)
    setLessonIndex(0)
  }
  function moveModule(index: number, offset: number) {
    mutate((content) => {
      const [item] = content.modules.splice(index, 1)
      content.modules.splice(index + offset, 0, item)
    })
    setModuleIndex(index + offset)
  }
  function addLesson() {
    if (!module) return
    mutate((content) => content.modules[moduleIndex].lessons.push({
      id: uuid(),
      title: `Materi ${content.modules[moduleIndex].lessons.length + 1}`,
      brief: defaultLessonBrief(),
      status: 'empty',
      blocks: [],
    }))
    setLessonIndex(module.lessons.length)
    setPreview(false)
  }
  function moveLesson(index: number, offset: number) {
    mutate((content) => {
      const lessons = content.modules[moduleIndex].lessons
      const [item] = lessons.splice(index, 1)
      lessons.splice(index + offset, 0, item)
    })
    setLessonIndex(index + offset)
  }
  function duplicateLesson(index: number) {
    if (!module) return
    mutate((content) => {
      const source = content.modules[moduleIndex].lessons[index]
      if (!source) return
      const copy: LearningLesson = {
        id: uuid(),
        title: `${source.title} (Salinan)`.slice(0, 160),
        brief: source.brief ? structuredClone(source.brief) : defaultLessonBrief(),
        status: source.blocks.length > 0 ? 'manual_draft' : 'empty',
        blocks: source.blocks.map((b) => ({ ...structuredClone(b), id: uuid() })),
      }
      content.modules[moduleIndex].lessons.splice(index + 1, 0, copy)
    })
    setLessonIndex(index + 1)
  }
  function updateLessonBrief(patch: Partial<LearningLessonBrief>) {
    mutate((content) => {
      const mod = content.modules[moduleIndex]
      const les = mod.lessons[lessonIndex]
      const currentBrief = les.brief ?? defaultLessonBrief()
      les.brief = { ...currentBrief, ...patch }
      if (les.status === 'reviewed') {
        les.status = 'needs_review'
        if (mod.quiz && mod.quiz.status === 'reviewed') mod.quiz.status = 'needs_review'
      }
    })
  }
  function markLessonReviewed() {
    if (!lesson) return
    if (lesson.blocks.length === 0) {
      setMessage({ kind: 'error', text: 'Materi masih kosong, tulis atau generate isi materi terlebih dahulu.' })
      return
    }
    const checkCount = countNeedsCheckMarkers(lesson.blocks)
    if (checkCount > 0) {
      setMessage({ kind: 'error', text: `Masih ada ${checkCount} penanda [PERLU CEK] pada materi ini. Selesaikan terlebih dahulu.` })
      return
    }
    mutate((content) => {
      content.modules[moduleIndex].lessons[lessonIndex].status = 'reviewed'
    })
    setMessage({ kind: 'ok', text: `Materi "${lesson.title}" ditandai sudah direview.` })
  }
  function markQuizReviewed() {
    if (!module?.quiz || module.quiz.questions.length === 0) return
    mutate((content) => {
      if (content.modules[moduleIndex].quiz) {
        content.modules[moduleIndex].quiz!.status = 'reviewed'
      }
    })
    setMessage({ kind: 'ok', text: 'Kuis modul ditandai sudah direview.' })
  }
  function addBlock(type: LearningBlock['type'], afterIndex: number) {
    if (!lesson) return
    const id = uuid()
    const block: LearningBlock = type === 'image' ? { id, type, imageId: '', alt: '', caption: '' }
      : type === 'youtube' ? { id, type, videoId: '', caption: '' }
      : { id, type, text: type === 'heading' ? 'Judul bagian' : type === 'callout' ? 'Catatan penting' : 'Tulis materi di sini.' }
    mutate((content) => {
      const mod = content.modules[moduleIndex]
      const les = mod.lessons[lessonIndex]
      les.blocks.splice(afterIndex + 1, 0, block)
      markLessonEdited(mod, les)
    })
  }
  function moveBlock(index: number, offset: number) {
    mutate((content) => {
      const mod = content.modules[moduleIndex]
      const les = mod.lessons[lessonIndex]
      const [item] = les.blocks.splice(index, 1)
      les.blocks.splice(index + offset, 0, item)
      markLessonEdited(mod, les)
    })
  }
  function removeModule() {
    if (!module || !window.confirm(`Hapus modul "${module.title}" dan semua materinya dari draf?`)) return
    mutate((content) => { content.modules.splice(moduleIndex, 1) })
    setModuleIndex(Math.max(0, moduleIndex - 1)); setLessonIndex(0)
  }
  function removeLesson() {
    if (!lesson || !window.confirm(`Hapus materi "${lesson.title}" dari draf?`)) return
    mutate((content) => { content.modules[moduleIndex].lessons.splice(lessonIndex, 1) })
    setLessonIndex(Math.max(0, lessonIndex - 1))
  }

  async function uploadImage(file: File, blockIndex: number, block: Extract<LearningBlock, { type: 'image' }>) {
    setUploadingBlock(block.id); setMessage(null)
    try {
      const form = new FormData(); form.append('image', file)
      const response = await fetch('/api/admin/learning/images', { method: 'POST', body: form })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error ?? 'Gambar gagal diunggah.')
      patchBlock(blockIndex, { ...block, imageId: body.imageId, alt: block.alt || 'Gambar materi' })
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Gambar gagal diunggah.' }) }
    finally { setUploadingBlock(null) }
  }

  async function ensureDraftSaved(): Promise<string | null> {
    if (!draft) return null
    let id = draft.id
    if (!id) {
      const create = await fetch('/api/admin/learning/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const created = await create.json().catch(() => ({}))
      if (!create.ok) throw new Error(created.error ?? 'Draf kelas gagal disimpan sebelum generate.')
      id = created.course.id as string
      const next = { ...draft, id, hasDraft: true }
      setDraft(next)
      setCourses((current) => [next as AdminLearningCourse, ...current.filter((course) => course.id !== id)])
      return id
    }
    const response = await fetch(`/api/admin/learning/courses/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, action: 'save' }),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error ?? 'Draf gagal disimpan sebelum generate.')
    return id
  }

  async function writeModuleWithAi(targetModuleId: string, options?: { overwrite?: boolean }) {
    if (!draft) return
    const targetModule = draft.content.modules.find((m) => m.id === targetModuleId)
    if (!targetModule) return

    const overwrite = options?.overwrite ?? false

    setWritingModuleId(targetModuleId)
    setWritingStatusText('Menyimpan draf...')
    setMessage(null)

    try {
      const courseId = await ensureDraftSaved()
      if (!courseId) return

      for (let lIdx = 0; lIdx < targetModule.lessons.length; lIdx += 1) {
        setWritingStatusText(`Materi ${lIdx + 1}/${targetModule.lessons.length}...`)
        const response = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${targetModuleId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            overwrite,
            step: { type: 'lesson', lessonIndex: lIdx },
          }),
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.error ?? `Materi ${lIdx + 1} gagal ditulis dengan AI.`)

        if (result.content) {
          setDraft((current) => current ? { ...current, content: result.content } : current)
          setCourses((current) => current.map((c) => c.id === courseId ? { ...c, content: result.content } : c))
        }
      }

      const needQuiz = targetModule.quizEnabled === true || targetModule.quiz !== null
      const isManual = draft.content.generation?.source === 'manual'
      if (needQuiz && !isManual) {
        setWritingStatusText('Kuis evaluasi...')
        const response = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${targetModuleId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            overwrite,
            step: { type: 'quiz' },
          }),
        })
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.error ?? 'Kuis modul gagal dibuat dengan AI.')

        if (result.content) {
          setDraft((current) => current ? { ...current, content: result.content } : current)
          setCourses((current) => current.map((c) => c.id === courseId ? { ...c, content: result.content } : c))
        }
      }

      setMessage({
        kind: 'ok',
        text: isManual
          ? 'Isi materi modul berhasil ditulis dengan AI. Review semua materi terlebih dahulu sebelum membuat kuis.'
          : overwrite
            ? 'Modul berhasil ditulis ulang dengan AI.'
            : 'Isi modul berhasil ditulis dengan AI. Tinjau materi sebelum publikasi.',
      })
    } catch (error) {
      mutate((content) => {
        if (content.generation?.modules) {
          content.generation.modules[targetModuleId] = 'failed'
        }
      })
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Modul gagal ditulis dengan AI.' })
    } finally {
      setWritingModuleId(null)
      setWritingStatusText(null)
    }
  }

  async function writeAllEmptyLessonsWithAi() {
    if (!draft) return
    const emptyTargets: Array<{ moduleId: string; moduleTitle: string; lessonIndex: number; lessonTitle: string }> = []
    draft.content.modules.forEach((mod) => {
      mod.lessons.forEach((les, lIdx) => {
        if (les.blocks.length === 0) {
          emptyTargets.push({ moduleId: mod.id, moduleTitle: mod.title, lessonIndex: lIdx, lessonTitle: les.title })
        }
      })
    })
    if (emptyTargets.length === 0) {
      setMessage({ kind: 'ok', text: 'Semua materi sudah memiliki isi.' })
      return
    }

    setWritingBulkText('Menyimpan draf...')
    setMessage(null)
    let successCount = 0
    const failedTitles: string[] = []

    try {
      const courseId = await ensureDraftSaved()
      if (!courseId) return

      for (let i = 0; i < emptyTargets.length; i += 1) {
        const target = emptyTargets[i]
        setWritingBulkText(`Generate ${i + 1}/${emptyTargets.length}: ${target.lessonTitle}`)
        try {
          const response = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${target.moduleId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              overwrite: false,
              step: { type: 'lesson', lessonIndex: target.lessonIndex },
            }),
          })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(result.error ?? 'Gagal')
          if (result.content) {
            setDraft((current) => current ? { ...current, content: result.content } : current)
            setCourses((current) => current.map((c) => c.id === courseId ? { ...c, content: result.content } : c))
          }
          successCount += 1
        } catch {
          failedTitles.push(target.lessonTitle)
        }
      }

      if (failedTitles.length === 0) {
        setMessage({ kind: 'ok', text: `${successCount} materi kosong berhasil ditulis AI. Silakan review sebelum terbit.` })
      } else {
        setMessage({ kind: 'error', text: `${successCount} berhasil, ${failedTitles.length} gagal (${failedTitles.join(', ')}). Pastikan brief materi sudah lengkap.` })
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Gagal generate materi kosong.' })
    } finally {
      setWritingBulkText(null)
    }
  }

  async function writeLessonWithAi(targetModuleId: string, targetLessonIndex: number, options?: { overwrite?: boolean }) {
    if (!draft) return
    const targetModule = draft.content.modules.find((m) => m.id === targetModuleId)
    if (!targetModule) return
    const targetLesson = targetModule.lessons[targetLessonIndex]
    if (!targetLesson) return

    const overwrite = options?.overwrite ?? true
    const key = `${targetModuleId}-${targetLessonIndex}`

    setWritingLessonKey(key)
    setMessage(null)

    try {
      const courseId = await ensureDraftSaved()
      if (!courseId) return

      const response = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${targetModuleId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overwrite,
          step: { type: 'lesson', lessonIndex: targetLessonIndex },
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error ?? 'Materi gagal ditulis dengan AI.')

      if (result.content) {
        setDraft((current) => current ? { ...current, content: result.content } : current)
        setCourses((current) => current.map((c) => c.id === courseId ? { ...c, content: result.content } : c))
      }

      setMessage({ kind: 'ok', text: `Materi "${targetLesson.title}" berhasil ${overwrite ? 'ditulis ulang' : 'ditulis'} dengan AI. Review isi sebelum menandai selesai.` })
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Materi gagal ditulis dengan AI.' })
    } finally {
      setWritingLessonKey(null)
    }
  }

  async function writeQuizWithAi(targetModuleId: string) {
    if (!draft) return
    setWritingQuizModuleId(targetModuleId)
    setMessage(null)

    try {
      const courseId = await ensureDraftSaved()
      if (!courseId) return

      const response = await fetch(`/api/admin/learning/courses/${courseId}/ai/modules/${targetModuleId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overwrite: true,
          step: { type: 'quiz' },
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error ?? 'Kuis modul gagal dibuat dengan AI.')

      if (result.content) {
        setDraft((current) => current ? { ...current, content: result.content } : current)
        setCourses((current) => current.map((c) => c.id === courseId ? { ...c, content: result.content } : c))
      }

      setMessage({ kind: 'ok', text: 'Kuis modul berhasil disusun dengan AI berdasarkan materi final. Silakan review kuis.' })
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Kuis modul gagal dibuat.' })
    } finally {
      setWritingQuizModuleId(null)
    }
  }

  async function save(action: 'save' | 'publish' | 'archive') {
    if (!draft) return
    setBusy(true); setMessage(null)
    try {
      let id = draft.id
      if (!id) {
        const create = await fetch('/api/admin/learning/courses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
        const created = await create.json()
        if (!create.ok) throw new Error(created.error ?? 'Kelas gagal dibuat.')
        id = created.course.id
        setDraft((current) => current ? { ...current, id } : current)
      }
      if (action !== 'save' || draft.id) {
        const response = await fetch(`/api/admin/learning/courses/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, action }) })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error ?? 'Perubahan gagal disimpan.')
      }
      const next = { ...draft, id, status: action === 'publish' ? 'published' as const : action === 'archive' ? 'archived' as const : draft.status, hasDraft: action === 'publish' ? false : action === 'archive' ? draft.hasDraft : true }
      setDraft(next)
      setCourses((current) => [next as AdminLearningCourse, ...current.filter((course) => course.id !== id)])
      setMessage({ kind: 'ok', text: action === 'publish' ? 'Kelas sudah terbit. Peserta baru akan memakai versi ini.' : action === 'archive' ? 'Kelas diarsipkan.' : 'Draf tersimpan.' })
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Perubahan gagal disimpan.' }) }
    finally { setBusy(false) }
  }

  return <div className="mx-auto max-w-[1500px] pb-8">
    <AiCourseWizardModal
      open={aiWizardOpen}
      categories={categories}
      onClose={() => setAiWizardOpen(false)}
      onCourseCreated={(course) => {
        setCourses((current) => [course, ...current.filter((item) => item.id !== course.id)])
      }}
      onCourseUpdated={(updatedCourse) => {
        setCourses((current) => current.map((item) => (item.id === updatedCourse.id ? updatedCourse : item)))
        setDraft((current) => (current?.id === updatedCourse.id ? structuredClone(updatedCourse) : current))
      }}
      onOpenEditor={(course) => {
        setAiWizardOpen(false)
        choose(course)
      }}
    />
    {!draft ? <><div className="flex flex-wrap items-end justify-between gap-4"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-brand-600">Admin Workspace</span><h1 className="mt-2 text-3xl font-bold text-[color:var(--hx-091b4a)]">Kelola Kelas</h1><p className="mt-2 text-sm text-[color:var(--hx-607596)]">Susun struktur manual lalu isi materi dengan AI, atau pakai wizard AI, kemudian review sebelum terbit.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" type="button" onClick={() => { setAiWizardOpen(true); setMessage(null) }}><Sparkles className="h-4 w-4" />Wizard AI</Button><button className={primary} type="button" onClick={() => { setDraft(freshManual()); setModuleIndex(0); setLessonIndex(0); setMessage(null) }}><Plus className="h-4 w-4" />Susun manual</button></div></div>
      <div className="mt-6 overflow-hidden rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white">{courses.length ? courses.map((course) => <div key={course.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-[color:var(--hx-e7eef8)] p-5 last:border-b-0"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-[color:var(--hx-091b4a)]">{course.title}</h2>{course.status === 'draft' && course.content.generation?.source === 'ai' && <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">Dibuat dengan bantuan AI · perlu ditinjau</span>}</div><p className="mt-1 text-xs font-semibold text-brand-700">{categories.find((category) => category.id === course.categoryId)?.name ?? "Tanpa kategori"}</p><p className="mt-1 text-xs text-[color:var(--hx-7387a3)]">{course.content.modules.length} modul · {course.participants} peserta · versi {course.versionNumber}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-[color:var(--hx-eaf7f1)] px-3 py-1 text-xs font-semibold text-[color:var(--hx-0a805d)]">{course.hasDraft ? 'Ada draf' : course.status === 'published' ? 'Terbit' : 'Arsip'}</span><button className={secondary} type="button" onClick={() => { choose(course); setPreview(true) }}><Eye className="h-4 w-4" />Pratinjau</button><button className={secondary} type="button" onClick={() => choose(course)}>Kelola</button></div></div>) : <div className="p-10 text-center"><BookOpen className="mx-auto h-10 w-10 text-brand-600" /><p className="mt-4 font-bold">Belum ada kelas</p><p className="mt-2 text-sm text-[color:var(--hx-607596)]">Buat kelas pertama, lalu tambah modul dan materi.</p></div>}</div>
      <section className="mt-5 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5"><h2 className="font-bold text-[color:var(--hx-091b4a)]">Kategori kelas</h2><p className="mt-1 text-sm text-[color:var(--hx-607596)]">Pilih salah satu kategori saat membuat kelas. Admin dapat menambah kategori sesuai materi baru.</p><div className="mt-4 flex flex-wrap gap-2">{categories.map((category) => <span key={category.id} className="rounded-full bg-[color:var(--hx-edf4ff)] px-3 py-1.5 text-xs font-semibold text-brand-700">{category.name}</span>)}</div><div className="mt-4 flex flex-wrap gap-2"><input className={`${inputClass} max-w-sm`} value={categoryName} maxLength={80} onChange={(event) => setCategoryName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void addCategory() }} placeholder="Nama kategori baru" aria-label="Nama kategori baru" /><button className={secondary} type="button" onClick={addCategory} disabled={categoryBusy || !categoryName.trim()}><Plus className="h-4 w-4" />Tambah kategori</button></div>{message && <p role={message.kind === "error" ? "alert" : "status"} className={`mt-3 text-sm ${message.kind === "error" ? "text-red-600" : "text-emerald-700"}`}>{message.text}</p>}</section></> : preview ? <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-200 bg-brand-50/80 p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-200/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-800">Mode Pratinjau</span>
              <h1 className="text-xl font-bold text-[color:var(--hx-091b4a)]">{draft.title || 'Kelas baru'}</h1>
            </div>
            <p className="mt-0.5 text-xs text-[color:var(--hx-586e90)]">Pratinjau materi dan kuis modul seperti yang dilihat oleh peserta kelas.</p>
          </div>
        </div>
        <button type="button" className={primary} onClick={() => setPreview(false)}><ArrowLeft className="h-4 w-4" /> Kembali mengedit</button>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <article className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-6 sm:p-8">
          {previewTarget === 'quiz' ? <div>
            <div className="border-b border-[color:var(--hx-eef4fc)] pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Kuis Modul {moduleIndex + 1} · {module?.title}</span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[color:var(--hx-091b4a)]">{module?.quiz?.title || 'Kuis Modul'}</h2>
              <p className="mt-1 text-xs text-[color:var(--hx-607596)]">Nilai lulus {module?.quiz?.passingPercent ?? 70}%. Anda dapat memilih jawaban dan menguji penilaian kuis di bawah ini.</p>
            </div>
            {!module?.quiz || module.quiz.questions.length === 0 ? <div className="my-8 rounded-xl border border-dashed border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-fbfdff)] p-10 text-center"><HelpCircle className="mx-auto h-8 w-8 text-[color:var(--hx-889cb8)]" /><p className="mt-3 text-sm font-semibold text-[color:var(--hx-405675)]">Modul ini belum memiliki soal kuis.</p><button type="button" className={`${secondary} mt-4`} onClick={() => setPreviewTarget('lesson')}>Lihat materi modul</button></div> : <div className="mt-6 space-y-5">
              {module.quiz.questions.map((question, qIdx) => {
                const selectedOpt = quizTestAnswers[question.id]
                return <fieldset key={question.id} className="rounded-xl border border-[color:var(--hx-dce8f7)] p-5">
                  <legend className="px-1 text-sm font-bold text-[color:var(--hx-1c3155)]"><span className="mr-1">{qIdx + 1}.</span><LearningFormattedText text={question.prompt} inlineOnly /></legend>
                  <div className="mt-3 space-y-2">
                    {question.options.map((opt, optIdx) => {
                      const isSelected = selectedOpt === optIdx
                      const isCorrect = question.correctIndex === optIdx
                      let stateClass = 'border-[color:var(--hx-e3eaf5)] text-[color:var(--hx-405675)] hover:bg-[color:var(--hx-f5f9ff)]'
                      if (quizChecked) {
                        if (isCorrect) stateClass = 'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold'
                        else if (isSelected && !isCorrect) stateClass = 'border-red-300 bg-red-50 text-red-900'
                      } else if (isSelected) {
                        stateClass = 'border-brand-500 bg-brand-50/70 text-brand-900 font-semibold'
                      }
                      return <label key={optIdx} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${stateClass}`}>
                        <input type="radio" name={`preview-q-${question.id}`} checked={isSelected} onChange={() => setQuizTestAnswers((prev) => ({ ...prev, [question.id]: optIdx }))} />
                        <span className="flex-1"><LearningFormattedText text={opt} inlineOnly /></span>
                        {quizChecked && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                      </label>
                    })}
                  </div>
                  {quizChecked && <div className="mt-3 rounded-lg bg-[color:var(--hx-f0f4fa)] p-3 text-xs leading-5 text-[color:var(--hx-334b6e)]"><strong className="text-brand-800">Pembahasan: </strong><LearningFormattedText text={question.explanation} inlineOnly /></div>}
                </fieldset>
              })}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--hx-e8edf5)] pt-5">
                <button type="button" className={primary} onClick={() => setQuizChecked(true)} disabled={module.quiz.questions.length === 0}>Periksa Jawaban</button>
                {quizChecked && (() => {
                  const total = module.quiz.questions.length
                  const correct = module.quiz.questions.filter((q) => quizTestAnswers[q.id] === q.correctIndex).length
                  const score = total > 0 ? Math.round((correct / total) * 100) : 0
                  const passed = score >= module.quiz.passingPercent
                  return <span className={`rounded-xl px-4 py-2 text-sm font-bold border ${passed ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>Skor Uji Coba: {score}% ({correct}/{total} benar) · {passed ? 'Lulus' : 'Belum lulus'}</span>
                })()}
              </div>
            </div>}
          </div> : <div>
            <div className="border-b border-[color:var(--hx-eef4fc)] pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Modul {moduleIndex + 1} · {module?.title || 'Modul'}</span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[color:var(--hx-091b4a)]">{lesson?.title || 'Materi'}</h2>
            </div>
            {!lesson || lesson.blocks.length === 0 ? <div className="my-10 rounded-2xl border border-dashed border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-fbfdff)] p-10 text-center"><BookOpen className="mx-auto h-8 w-8 text-[color:var(--hx-889cb8)]" /><p className="mt-3 text-sm font-semibold text-[color:var(--hx-405675)]">Materi ini belum memiliki blok konten.</p><p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Kembali ke editor untuk menulis materi secara manual atau generate dengan AI.</p><button type="button" className={`${secondary} mt-4`} onClick={() => setPreview(false)}>Kembali mengedit</button></div> : <div className="mt-4 space-y-3">
              {lesson.blocks.map((block) => <LessonBlockPreview key={block.id} block={block} />)}
            </div>}
          </div>}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--hx-e8edf5)] pt-6">
            {prevActivity ? <button type="button" className={secondary} onClick={() => { setModuleIndex(prevActivity.moduleIndex); if (prevActivity.target === 'lesson') { setLessonIndex(prevActivity.lessonIndex ?? 0); setPreviewTarget('lesson') } else { setPreviewTarget('quiz'); setQuizTestAnswers({}); setQuizChecked(false) } }}><ArrowLeft className="h-4 w-4" /><span className="max-w-[200px] truncate">{prevActivity.title}</span></button> : <div />}
            {nextActivity ? <button type="button" className={primary} onClick={() => { setModuleIndex(nextActivity.moduleIndex); if (nextActivity.target === 'lesson') { setLessonIndex(nextActivity.lessonIndex ?? 0); setPreviewTarget('lesson') } else { setPreviewTarget('quiz'); setQuizTestAnswers({}); setQuizChecked(false) } }}><span className="max-w-[200px] truncate">{nextActivity.title}</span><ArrowRight className="h-4 w-4" /></button> : <div />}
          </div>
        </article>

        <aside className="space-y-3 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-4 xl:sticky xl:top-24">
          <div className="flex items-center justify-between border-b border-[color:var(--hx-eef4fc)] pb-3">
            <h3 className="font-bold text-[color:var(--hx-091b4a)]">Daftar Materi</h3>
            <span className="text-xs font-semibold text-[color:var(--hx-7184a1)]">{draft.content.modules.reduce((sum, m) => sum + m.lessons.length + (m.quiz ? 1 : 0), 0)} aktivitas</span>
          </div>
          {draft.content.modules.map((mod, mIdx) => <div key={mod.id} className="rounded-xl border border-[color:var(--hx-e4ecf7)] p-2.5">
            <div className="px-2 py-1 text-xs font-bold text-[color:var(--hx-1f375f)]">{mIdx + 1}. {mod.title}</div>
            <div className="mt-1.5 space-y-1">
              {mod.lessons.map((les, lIdx) => {
                const isActive = previewTarget === 'lesson' && moduleIndex === mIdx && lessonIndex === lIdx
                return <button key={les.id} type="button" onClick={() => { setModuleIndex(mIdx); setLessonIndex(lIdx); setPreviewTarget('lesson') }} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${isActive ? 'bg-brand-600 font-semibold text-white shadow-sm' : 'text-[color:var(--hx-4e6587)] hover:bg-[color:var(--hx-f2f6fc)]'}`}><BookOpen className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{les.title}</span></button>
              })}
              {mod.quiz && <button type="button" onClick={() => { setModuleIndex(mIdx); setPreviewTarget('quiz'); setQuizTestAnswers({}); setQuizChecked(false) }} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${previewTarget === 'quiz' && moduleIndex === mIdx ? 'bg-brand-600 font-semibold text-white shadow-sm' : 'text-[color:var(--hx-4e6587)] hover:bg-[color:var(--hx-f2f6fc)]'}`}><HelpCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" /><span className="truncate">Kuis: {mod.quiz.title}</span></button>}
            </div>
          </div>)}
        </aside>
      </div>
    </div> : <>
      <div className="flex flex-wrap items-start justify-between gap-4"><div><button type="button" onClick={() => { setDraft(null); setMessage(null) }} className="inline-flex items-center gap-2 text-sm text-[color:var(--hx-667b9a)] hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Daftar kelas</button><h1 className="mt-3 text-3xl font-bold text-[color:var(--hx-091b4a)]">Editor Materi</h1><p className="mt-1 text-sm text-[color:var(--hx-607596)]">{draft.title || 'Kelas baru'} · {draft.hasDraft ? 'Draf' : 'Terbit'}{draft.content.generation?.source === 'manual' ? ' · Struktur Manual' : ''}</p></div><div className="flex flex-wrap gap-2">{emptyImageSlotCount > 0 && <button type="button" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50" onClick={clearEmptyImageSlots}><Trash2 className="h-3.5 w-3.5 text-amber-700" />Hapus slot gambar ({emptyImageSlotCount})</button>}<button className={secondary} type="button" onClick={() => { setPreview(true); setPreviewTarget('lesson') }}><Eye className="h-4 w-4" />Pratinjau materi</button><button className={secondary} type="button" onClick={() => save('save')} disabled={busy || uploadingBlock !== null || writingModuleId !== null || writingBulkText !== null}><Save className="h-4 w-4" />Simpan draf</button><button className={primary} type="button" onClick={() => save('publish')} disabled={busy || uploadingBlock !== null || writingModuleId !== null || writingBulkText !== null}>Publikasikan</button></div></div>
      {message && <p role={message.kind === 'error' ? 'alert' : 'status'} className={`mt-4 rounded-xl px-4 py-3 text-sm ${message.kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{message.text}</p>}
      {(() => {
        const issues = [
          ...(!draft.categoryId ? ['Pilih kategori kelas terlebih dahulu.'] : []),
          ...getPublicationIssues(draft.content),
        ]
        if (issues.length === 0) return null
        return <details className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900"><summary className="cursor-pointer font-semibold">Syarat terbit: masih ada {issues.length} hal yang perlu diselesaikan</summary><ul className="mt-2 list-disc space-y-1 pl-5">{issues.slice(0, 8).map((issue, idx) => <li key={idx}>{issue}</li>)}{issues.length > 8 && <li>...dan {issues.length - 8} lainnya.</li>}</ul></details>
      })()}
      <section className="mt-5 grid gap-4 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5 md:grid-cols-2"><label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Judul kelas<input className={`mt-2 ${inputClass}`} value={draft.title} maxLength={160} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Persiapan SKD CPNS untuk Pemula" /></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Alamat kelas<input className={`mt-2 ${inputClass}`} value={draft.slug} maxLength={100} onChange={(event) => setDraft({ ...draft, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} placeholder="persiapan-skd-cpns-pemula" /></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Kategori kelas<select className={`mt-2 ${inputClass}`} value={draft.categoryId ?? ""} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value || null })}><option value="">Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Level kelas<select className={`mt-2 ${inputClass}`} value={draft.level ?? 'pemula'} onChange={(event) => setDraft({ ...draft, level: event.target.value as 'pemula' | 'menengah' })}><option value="pemula">Pemula</option><option value="menengah">Menengah</option></select></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)] md:col-span-2">Target peserta (untuk AI &amp; katalog)<input className={`mt-2 ${inputClass}`} value={draft.targetAudience ?? ''} maxLength={200} onChange={(event) => setDraft({ ...draft, targetAudience: event.target.value })} placeholder="Fresh graduate yang baru pertama kali ikut seleksi CPNS" /></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)] md:col-span-2">Ringkasan kelas<textarea className={`mt-2 ${inputClass}`} rows={2} value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} placeholder="2-3 kalimat ringkasan yang tampil di katalog user" /></label><label className="text-sm font-semibold text-[color:var(--hx-20375c)] md:col-span-2">Gaya bahasa &amp; catatan untuk AI (opsional)<textarea className={`mt-2 ${inputClass}`} rows={2} value={draft.styleNotes ?? ''} maxLength={1000} onChange={(event) => setDraft({ ...draft, styleNotes: event.target.value })} placeholder="Misal: Bahasa santai tapi baku, sertakan contoh soal nyata, hindari istilah asing" /></label></section>
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[290px_minmax(0,1fr)]"><aside className="space-y-3 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-4 xl:sticky xl:top-24"><div className="flex items-center justify-between gap-2"><h2 className="font-bold text-[color:var(--hx-091b4a)]">Struktur kelas</h2></div>{draft.status === 'draft' && draft.content.modules.some((m) => m.lessons.some((l) => l.blocks.length === 0)) && <button type="button" disabled={writingBulkText !== null || busy || writingModuleId !== null} onClick={() => void writeAllEmptyLessonsWithAi()} className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50">{writingBulkText ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}{writingBulkText || 'Generate semua yang kosong'}</button>}{draft.content.modules.map((item, index) => <div key={item.id} className="rounded-xl border border-[color:var(--hx-e3eaf5)] p-2"><div className="flex items-center gap-1"><button type="button" onClick={() => { setModuleIndex(index); setLessonIndex(0) }} className={`min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-left text-sm font-semibold ${moduleIndex === index ? 'bg-[color:var(--hx-e8f1ff)] text-brand-700' : 'text-[color:var(--hx-34496c)]'}`}>{index + 1}. {item.title}</button><button type="button" aria-label="Pindah modul ke atas" disabled={index === 0} onClick={() => moveModule(index, -1)} className="rounded p-1 text-[color:var(--hx-6c82a0)] disabled:opacity-25"><ArrowUp className="h-3.5 w-3.5" /></button><button type="button" aria-label="Pindah modul ke bawah" disabled={index === draft.content.modules.length - 1} onClick={() => moveModule(index, 1)} className="rounded p-1 text-[color:var(--hx-6c82a0)] disabled:opacity-25"><ArrowDown className="h-3.5 w-3.5" /></button></div>{moduleIndex === index && <div className="mt-1 space-y-1">{item.lessons.map((entry, lessonNo) => { const effStatus = resolveEffectiveLessonStatus(entry); const badge = STATUS_BADGE[effStatus]; return <div key={entry.id} className="flex items-center gap-1"><button type="button" onClick={() => setLessonIndex(lessonNo)} className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs ${lessonIndex === lessonNo ? 'bg-brand-600 font-semibold text-white' : 'text-[color:var(--hx-607596)] hover:bg-[color:var(--hx-f2f6fc)]'}`}><span className={`h-2 w-2 shrink-0 rounded-full ${badge.dot}`} title={badge.label} /><span className="truncate">{entry.title}</span></button>{lessonIndex === lessonNo && <div className="flex shrink-0"><button type="button" aria-label="Pindah materi ke atas" disabled={lessonNo === 0} onClick={() => moveLesson(lessonNo, -1)} className="rounded p-1 text-[color:var(--hx-6c82a0)] disabled:opacity-25"><ArrowUp className="h-3 w-3" /></button><button type="button" aria-label="Pindah materi ke bawah" disabled={lessonNo === item.lessons.length - 1} onClick={() => moveLesson(lessonNo, 1)} className="rounded p-1 text-[color:var(--hx-6c82a0)] disabled:opacity-25"><ArrowDown className="h-3 w-3" /></button><button type="button" aria-label="Duplikat materi" onClick={() => duplicateLesson(lessonNo)} className="rounded p-1 text-[color:var(--hx-6c82a0)] hover:text-brand-700"><Copy className="h-3 w-3" /></button></div>}</div> })}
        <button type="button" onClick={addLesson} className="w-full px-3 py-2 text-left text-xs font-semibold text-brand-700">+ Tambah materi</button></div>}</div>)}<button type="button" onClick={addModule} className={`${secondary} w-full`}><Plus className="h-4 w-4" />Tambah modul</button></aside>
        <div className="space-y-4">{module ? <><section className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5"><label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Nama modul<input className={`mt-2 ${inputClass}`} value={module.title} onChange={(event) => mutate((content) => { content.modules[moduleIndex].title = event.target.value })} /></label><label className="mt-4 block text-sm font-semibold text-[color:var(--hx-20375c)]">Keterangan modul<textarea className={`mt-2 ${inputClass}`} rows={2} value={module.description} onChange={(event) => mutate((content) => { content.modules[moduleIndex].description = event.target.value })} /></label><div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[color:var(--hx-e4ecf7)] bg-[color:var(--hx-fbfdff)] px-4 py-3 text-xs"><label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[color:var(--hx-20375c)]"><input type="checkbox" checked={module.quizEnabled ?? true} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quizEnabled = event.target.checked })} />Pakai kuis di modul ini</label>{(module.quizEnabled ?? true) && <label className="inline-flex items-center gap-2 text-[color:var(--hx-405675)]"><span>Target jumlah soal:</span><select className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs font-semibold text-[color:var(--hx-20375c)]" value={module.quizQuestionCount ?? 5} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quizQuestionCount = Number(event.target.value) })}>{[3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} soal</option>)}</select></label>}</div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><button type="button" className="inline-flex items-center gap-2 text-xs font-semibold text-red-600" onClick={removeModule}><Trash2 className="h-4 w-4" />Hapus modul</button>{draft.status === 'draft' && (() => { const isModuleEmpty = module.lessons.every((l) => l.blocks.length === 0); const isModuleBusy = writingModuleId === module.id; return isModuleEmpty ? <Button type="button" variant="secondary" size="sm" disabled={isModuleBusy || busy || writingBulkText !== null} onClick={() => void writeModuleWithAi(module.id, { overwrite: false })}>{isModuleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{isModuleBusy ? (writingStatusText ? `Menulis (${writingStatusText})` : 'Menulis...') : 'Tulis Modul dengan AI'}</Button> : <Button type="button" variant="outline" size="sm" disabled={isModuleBusy || busy || writingBulkText !== null} onClick={() => { if (window.confirm(`Generate ulang seluruh isi modul "${module.title}" dengan AI? Seluruh materi dan kuis yang ada di modul ini akan ditimpa dengan konten baru.`)) { void writeModuleWithAi(module.id, { overwrite: true }) } }} className="border-brand-200 text-brand-700 hover:bg-brand-50">{isModuleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{isModuleBusy ? (writingStatusText ? `Menulis ulang (${writingStatusText})` : 'Menulis ulang...') : 'Generate Ulang Modul (AI)'}</Button> })()}</div></section>
          {lesson ? (() => {
            const lessonStatus = resolveEffectiveLessonStatus(lesson)
            const lessonBadge = STATUS_BADGE[lessonStatus]
            const needsCheckCount = countNeedsCheckMarkers(lesson.blocks)
            const brief = lesson.brief ?? defaultLessonBrief()
            return <section className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hx-eef4fc)] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${lessonBadge.badge}`}><span className={`h-2 w-2 rounded-full ${lessonBadge.dot}`} />{lessonBadge.label}</span>
                  {needsCheckCount > 0 && <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"><AlertTriangle className="h-3.5 w-3.5" />{needsCheckCount} penanda [PERLU CEK]</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lessonStatus !== 'reviewed' && <button type="button" onClick={markLessonReviewed} disabled={lesson.blocks.length === 0 || needsCheckCount > 0} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"><CheckCircle2 className="h-4 w-4" />Tandai sudah direview</button>}
                  {draft.status === 'draft' && <Button type="button" variant="secondary" size="sm" disabled={writingLessonKey === `${module.id}-${lessonIndex}` || busy || writingModuleId !== null || writingBulkText !== null} onClick={() => { const isLessonEmpty = lesson.blocks.length === 0; if (!isLessonEmpty && !window.confirm(`Generate ulang isi materi "${lesson.title}" dengan AI? Konten materi saat ini akan ditimpa.`)) return; void writeLessonWithAi(module.id, lessonIndex, { overwrite: true }) }}>{writingLessonKey === `${module.id}-${lessonIndex}` ? <Loader2 className="h-4 w-4 animate-spin" /> : lesson.blocks.length === 0 ? <Sparkles className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{writingLessonKey === `${module.id}-${lessonIndex}` ? 'Menulis materi...' : lesson.blocks.length === 0 ? 'Generate isi materi' : 'Generate ulang materi (AI)'}</Button>}
                </div>
              </div>
              <label className="mt-4 block text-sm font-semibold text-[color:var(--hx-20375c)]">Judul materi<input className={`mt-2 ${inputClass}`} value={lesson.title} onChange={(event) => mutate((content) => { content.modules[moduleIndex].lessons[lessonIndex].title = event.target.value })} /></label>
              <details open className="mt-4 rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-fbfdff)] p-4">
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-brand-700">Brief Materi (acuan penulisan AI · tidak tampil ke user)</summary>
                <div className="mt-3 space-y-3">
                  <label className="block text-xs font-semibold text-[color:var(--hx-20375c)]">Tujuan belajar (wajib untuk generate AI)<input className={`mt-1.5 ${inputClass}`} maxLength={300} value={brief.objective} onChange={(event) => updateLessonBrief({ objective: event.target.value })} placeholder="Setelah materi ini, peserta bisa membedakan 4 pilar dan tahu bentuk soalnya" /></label>
                  <div>
                    <span className="block text-xs font-semibold text-[color:var(--hx-20375c)]">Poin wajib dibahas (urut sesuai alur materi)</span>
                    <div className="mt-1.5 space-y-2">
                      {(brief.keyPoints.length ? brief.keyPoints : ['']).map((point, pIdx) => <div key={pIdx} className="flex items-center gap-2"><span className="w-5 text-right text-xs font-semibold text-[color:var(--hx-7184a1)]">{pIdx + 1}.</span><input className={inputClass} maxLength={200} value={point} onChange={(event) => { const next = [...(brief.keyPoints.length ? brief.keyPoints : [''])]; next[pIdx] = event.target.value; updateLessonBrief({ keyPoints: next }) }} placeholder="Contoh: Pengertian singkat tiap pilar & contoh soal" /><button type="button" aria-label="Hapus poin" disabled={(brief.keyPoints.length || 1) <= 1} onClick={() => { const next = brief.keyPoints.filter((_, idx) => idx !== pIdx); updateLessonBrief({ keyPoints: next.length ? next : [''] }) }} className="rounded p-1.5 text-red-500 disabled:opacity-25"><Trash2 className="h-4 w-4" /></button></div>)}
                      {(brief.keyPoints.length || 1) < 10 && <button type="button" onClick={() => updateLessonBrief({ keyPoints: [...brief.keyPoints, ''] })} className="text-xs font-semibold text-brand-700 hover:underline">+ Tambah poin bahasan</button>}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                    <label className="block text-xs font-semibold text-[color:var(--hx-20375c)]">Referensi / fakta acuan (opsional)<textarea className={`mt-1.5 ${inputClass}`} rows={2} maxLength={4000} value={brief.references ?? ''} onChange={(event) => updateLessonBrief({ references: event.target.value })} placeholder="Tempel kisi-kisi resmi, angka, atau kutipan acuan agar AI tidak mengarang" /></label>
                    <label className="block text-xs font-semibold text-[color:var(--hx-20375c)]">Panjang materi<select className={`mt-1.5 ${inputClass}`} value={brief.length ?? 'sedang'} onChange={(event) => updateLessonBrief({ length: event.target.value as LearningLessonLength })}><option value="singkat">Singkat (~300 kata)</option><option value="sedang">Sedang (~600 kata)</option><option value="panjang">Panjang (~1000 kata)</option></select></label>
                  </div>
                </div>
              </details>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><button type="button" className="inline-flex items-center gap-2 text-xs font-semibold text-red-600" onClick={removeLesson}><Trash2 className="h-4 w-4" />Hapus materi</button></div><div className="mt-5 space-y-3">{lesson.blocks.map((block, index) => <div key={block.id} className="rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-fbfdff)] p-4"><div className="mb-3 flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-wider text-brand-700">{block.type === 'youtube' ? 'Video YouTube' : block.type === 'image' ? 'Gambar' : block.type === 'callout' ? 'Catatan' : block.type === 'heading' ? 'Judul bagian' : 'Teks'}</span><div className="flex gap-1"><button type="button" aria-label="Pindah ke atas" disabled={index === 0} onClick={() => moveBlock(index, -1)} className="rounded p-1.5 text-[color:var(--hx-6c82a0)] disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button><button type="button" aria-label="Pindah ke bawah" disabled={index === lesson.blocks.length - 1} onClick={() => moveBlock(index, 1)} className="rounded p-1.5 text-[color:var(--hx-6c82a0)] disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button><button type="button" aria-label="Hapus blok" onClick={() => mutate((content) => { const mod = content.modules[moduleIndex]; const les = mod.lessons[lessonIndex]; les.blocks.splice(index, 1); markLessonEdited(mod, les) })} className="rounded p-1.5 text-red-500"><Trash2 className="h-4 w-4" /></button></div></div>
            {'text' in block && <textarea className={inputClass} rows={block.type === 'paragraph' ? 5 : 2} value={block.text} onChange={(event) => patchBlock(index, { ...block, text: event.target.value })} />}
            {block.type === 'image' && <div className="space-y-3 text-center">{!block.imageId && block.alt && <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-3 text-left"><div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800"><Sparkles className="h-3.5 w-3.5" />Saran Visual AI</span><button type="button" className="text-xs font-semibold text-brand-700 hover:underline" onClick={() => { void navigator.clipboard.writeText(block.alt); setMessage({ kind: 'ok', text: 'Deskripsi saran visual disalin ke clipboard.' }) }}>Salin saran visual</button></div><p className="mt-1 text-xs text-amber-900">{block.alt}</p></div>}{block.imageId && <Image src={`/api/learning/images/${block.imageId}`} alt={block.alt} width={1200} height={760} unoptimized className="mx-auto h-auto max-h-72 w-auto max-w-full rounded-lg object-contain" />}<input ref={(node) => { fileInputs.current[block.id] = node }} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadImage(file, index, block); event.currentTarget.value = '' }} /><button type="button" disabled={uploadingBlock === block.id} onClick={() => fileInputs.current[block.id]?.click()} className={secondary}><ImagePlus className="h-4 w-4" />{uploadingBlock === block.id ? 'Mengunggah...' : block.imageId ? 'Ganti gambar' : 'Unggah gambar'}</button><input className={inputClass} value={block.alt} onChange={(event) => patchBlock(index, { ...block, alt: event.target.value })} placeholder="Teks alternatif gambar" /><input className={`${inputClass} text-center`} value={block.caption} onChange={(event) => patchBlock(index, { ...block, caption: event.target.value })} placeholder="Keterangan di bawah gambar" /></div>}
            {block.type === 'youtube' && <div className="space-y-3 text-center">{block.videoId && <iframe title={block.caption || 'Pratinjau video'} src={`https://www.youtube-nocookie.com/embed/${block.videoId}`} className="mx-auto aspect-video w-full max-w-[760px] rounded-lg" allowFullScreen loading="lazy" />}<label className="block text-left text-xs font-semibold text-[color:var(--hx-405675)]">Tautan YouTube<input key={block.id} className={`mt-2 ${inputClass}`} defaultValue={block.videoId ? `https://www.youtube.com/watch?v=${block.videoId}` : ''} onBlur={(event) => { const value = event.target.value.trim(); const id = parseYouTubeId(value); if (value && !id) setMessage({ kind: 'error', text: 'Tautan video harus berasal dari YouTube.' }); else { patchBlock(index, { ...block, videoId: id ?? '' }); setMessage(null) } }} placeholder="https://www.youtube.com/watch?v=..." /></label><input className={`${inputClass} text-center`} value={block.caption} onChange={(event) => patchBlock(index, { ...block, caption: event.target.value })} placeholder="Keterangan di bawah video" /></div>}
          <InsertBlockButtons compact onInsert={(type) => addBlock(type, index)} /></div>)}<InsertBlockButtons onInsert={(type) => addBlock(type, lesson.blocks.length - 1)} /></div></section>
          })() : <div className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-8 text-center"><p className="text-sm text-[color:var(--hx-607596)]">Modul ini belum memiliki materi.</p><button className={`${primary} mt-4`} type="button" onClick={addLesson}>Tambah materi</button></div>}
          {(() => {
            const allLessonsReviewed = module.lessons.length > 0 && module.lessons.every((l) => resolveEffectiveLessonStatus(l) === 'reviewed')
            const quizStatus = module.quiz ? resolveEffectiveQuizStatus(module.quiz) : 'empty'
            const quizBadge = STATUS_BADGE[quizStatus]
            const isManual = draft.content.generation?.source === 'manual'
            const canGenerateQuiz = draft.status === 'draft' && (module.quizEnabled ?? true) && (!isManual || allLessonsReviewed)
            return <section className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-[color:var(--hx-091b4a)]">Kuis modul</h2>{module.quiz && <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${quizBadge.badge}`}><span className={`h-2 w-2 rounded-full ${quizBadge.dot}`} />{quizBadge.label}</span>}</div><p className="mt-1 text-xs text-[color:var(--hx-607596)]">{isManual && !allLessonsReviewed ? 'Tandai semua materi di modul ini sudah direview sebelum membuat kuis.' : 'Pertanyaan disusun berdasarkan isi materi final modul ini.'}</p></div><div className="flex flex-wrap items-center gap-2">{module.quiz && quizStatus !== 'reviewed' && <button type="button" onClick={markQuizReviewed} disabled={module.quiz.questions.length === 0} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"><CheckCircle2 className="h-4 w-4" />Tandai kuis direview</button>}{!module.quiz && draft.status === 'draft' && (module.quizEnabled ?? true) && <Button type="button" variant="secondary" size="sm" disabled={!canGenerateQuiz || writingQuizModuleId === module.id || busy || writingModuleId !== null || writingBulkText !== null} onClick={() => void writeQuizWithAi(module.id)}>{writingQuizModuleId === module.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{writingQuizModuleId === module.id ? 'Menyusun kuis...' : 'Generate kuis (AI)'}</Button>}{!module.quiz && <button className={secondary} type="button" onClick={() => mutate((content) => { content.modules[moduleIndex].quiz = { id: uuid(), title: 'Kuis singkat', passingPercent: 70, status: 'empty', questions: [] } })}><Plus className="h-4 w-4" />Tambah kuis manual</button>}</div></div>{module.quiz && <div className="mt-4 space-y-4"><div className="grid gap-3 sm:grid-cols-[1fr_130px]"><input className={inputClass} value={module.quiz.title} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quiz!.title = event.target.value; markQuizEdited(content.modules[moduleIndex]) })} aria-label="Judul kuis" /><label className="text-xs text-[color:var(--hx-607596)]">Nilai lulus %<input type="number" min={0} max={100} className={`mt-1 ${inputClass}`} value={module.quiz.passingPercent} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quiz!.passingPercent = Number(event.target.value); markQuizEdited(content.modules[moduleIndex]) })} /></label></div>{module.quiz.questions.map((question, questionIndex) => <div key={question.id} className="rounded-xl border border-[color:var(--hx-dce8f7)] p-4"><div className="flex justify-between gap-3"><strong className="text-sm">Pertanyaan {questionIndex + 1}</strong><button type="button" aria-label="Hapus pertanyaan" onClick={() => mutate((content) => { content.modules[moduleIndex].quiz!.questions.splice(questionIndex, 1); markQuizEdited(content.modules[moduleIndex]) })} className="text-red-600"><Trash2 className="h-4 w-4" /></button></div><input className={`mt-3 ${inputClass}`} value={question.prompt} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quiz!.questions[questionIndex].prompt = event.target.value; markQuizEdited(content.modules[moduleIndex]) })} aria-label={`Isi pertanyaan ${questionIndex + 1}`} />{question.options.map((option, optionIndex) => <label key={optionIndex} className="mt-2 flex items-center gap-2"><input type="radio" name={`correct-${question.id}`} checked={question.correctIndex === optionIndex} onChange={() => mutate((content) => { content.modules[moduleIndex].quiz!.questions[questionIndex].correctIndex = optionIndex; markQuizEdited(content.modules[moduleIndex]) })} aria-label={`Jawaban benar pilihan ${optionIndex + 1}`} /><input className={inputClass} value={option} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quiz!.questions[questionIndex].options[optionIndex] = event.target.value; markQuizEdited(content.modules[moduleIndex]) })} aria-label={`Pilihan ${optionIndex + 1}`} /></label>)}<textarea className={`mt-2 ${inputClass}`} rows={2} value={question.explanation} onChange={(event) => mutate((content) => { content.modules[moduleIndex].quiz!.questions[questionIndex].explanation = event.target.value; markQuizEdited(content.modules[moduleIndex]) })} aria-label="Pembahasan jawaban" placeholder="Pembahasan jawaban" /></div>)}<div className="flex flex-wrap gap-2"><button className={secondary} type="button" onClick={() => mutate((content) => { const question: LearningQuestion = { id: uuid(), prompt: 'Tulis pertanyaan', options: ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D'], correctIndex: 0, explanation: 'Jelaskan mengapa jawaban ini benar.' }; content.modules[moduleIndex].quiz!.questions.push(question); markQuizEdited(content.modules[moduleIndex]) })}>+ Pertanyaan</button>{draft.status === 'draft' && <Button type="button" variant="secondary" size="sm" disabled={!canGenerateQuiz || writingQuizModuleId === module.id || busy || writingModuleId !== null || writingBulkText !== null} onClick={() => { if (module.quiz!.questions.length > 0 && !window.confirm('Generate ulang kuis modul ini dengan AI? Soal kuis yang ada saat ini akan ditimpa.')) return; void writeQuizWithAi(module.id) }}>{writingQuizModuleId === module.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{writingQuizModuleId === module.id ? 'Menyusun kuis...' : 'Generate ulang kuis (AI)'}</Button>}<button className={secondary} type="button" onClick={() => mutate((content) => { content.modules[moduleIndex].quiz = null })}>Hapus kuis</button></div></div>}</section>
          })()}
        </> : <div className="rounded-2xl border border-[color:var(--hx-dce8f7)] bg-white p-8 text-center"><p className="text-sm text-[color:var(--hx-607596)]">Tambahkan modul untuk mulai menyusun kelas.</p><button className={`${primary} mt-4`} type="button" onClick={addModule}>Tambah modul</button></div>}</div></div>
      {draft.id && draft.status === 'published' && <button type="button" className="mt-8 text-sm text-red-600 hover:underline" onClick={() => save('archive')}>Arsipkan kelas</button>}
    </>}
  </div>
}
