'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CirclePlus,
  Download,
  Eye,
  FileSpreadsheet,
  GripVertical,
  ImagePlus,
  LoaderCircle,
  Lock,
  Pencil,
  Save,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BookOpenCheck, FileQuestion, ShieldCheck } from '@/components/ui/theme-icons'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type { SkdPackageType, SkdTopicSlug } from '@/db/schema/tryouts'
import type { AdminQuestionBankItem } from '@/features/tryouts/admin.service'
import { TryoutFormattedText } from '@/features/tryouts/components/TryoutFormattedText'
import {
  applyBulkSubtopic,
  applyCategoryChangeToDraft,
  applySkdSectionlessLock,
  computeSkdReadiness,
  convertQuestionTopic,
  createSkdBlankDraft,
  createSkdPresetDraft,
  createSkdScoringConfig,
  getDefaultTopicDurationMinutes,
  inheritSubtopic,
  isBlankTryoutQuestion,
  normalizeSkdExamInput,
  resolveSkdPackageType,
  SKD_DEFAULT_DESCRIPTION,
  SKD_DEFAULT_DURATION_MINUTES,
  SKD_DEFAULT_INSTRUCTIONS,
  SKD_TOPIC_DEFAULT_DESCRIPTION,
  SKD_TOPIC_DEFAULT_INSTRUCTIONS,
  SKD_TOPIC_LABELS,
  SKD_TOPIC_ORDER,
  validateTkpOptionPoints,
} from '@/features/tryouts/skd-admin'
import {
  formatWibDateTime,
  fromWibDateTimeLocal,
  toWibDateTimeLocal,
} from '@/features/tryouts/simulation'
import {
  SKD_SUBTOPICS,
  findSubtopic,
  getSubtopicsByTopic,
} from '@/features/tryouts/subtopics'
import {
  generateSkdCsvTemplate,
  parseSkdImport,
  type SkdImportResult,
} from '@/features/tryouts/skd-import'
import {
  getTryoutTopics,
  getTryoutTotalDuration,
  slugifyTryoutTitle,
  TryoutExamInputSchema,
  TryoutQuestionSaveSchema,
  TryoutQuestionSchema,
  TRYOUT_ACCESS_TYPES,
  TRYOUT_CATEGORIES,
  type TryoutExamInput,
} from '@/features/tryouts/schema'

export type AdminTryoutExam = Omit<TryoutExamInput, 'content'> & {
  id: string
  content: TryoutExamInput['content']
  publishedAt: string | null
  updatedAt: string
  rankedAttemptCount?: number
  attemptCount?: number
}

const blankDraft = (): TryoutExamInput => createSkdBlankDraft()

function newId() { return crypto.randomUUID() }
function clone<T>(value: T): T { return structuredClone(value) }
function toDateTimeLocal(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}
function fromDateTimeLocal(value: string) { return value ? new Date(value).toISOString() : null }

function AutoResizeTextarea({ value, style, onValueChange, onKeyDown, ...props }: React.ComponentProps<'textarea'> & { value: string; onValueChange: (value: string) => void }) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const resize = React.useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [])

  React.useLayoutEffect(resize, [resize, value])
  React.useEffect(() => {
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [resize])

  return <textarea {...props} ref={textareaRef} value={value} onKeyDown={(event) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
    event.preventDefault()
    const textarea = event.currentTarget
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    onValueChange(`${textarea.value.slice(0, start)}\t${textarea.value.slice(start)}`)
    requestAnimationFrame(() => textarea.setSelectionRange(start + 1, end + 1))
  }} style={{ ...style, tabSize: 4, overflowY: 'hidden', resize: 'none' }} />
}

function TryoutImageEditor({ imageId, label, busy, onUpload, onRemove }: {
  imageId?: string | null
  label: string
  busy: boolean
  onUpload: (file: File) => void
  onRemove: () => void
}) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  return <div className="rounded-xl border border-dashed border-[color:var(--hx-c8d9ee)] bg-[color:var(--hx-f8fbff)] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold text-[color:var(--hx-405778)]">{label}</p><p className="mt-0.5 text-[11px] text-[color:var(--hx-8292a8)]">JPG, PNG, atau WebP · maksimal 5 MB</p></div><div className="flex flex-wrap gap-2"><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.currentTarget.value = '' }} /><button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--hx-bfd3f1)] bg-white px-3 py-2 text-xs font-bold text-brand-700 disabled:opacity-50">{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}{imageId ? 'Ganti gambar' : 'Unggah gambar'}</button>{imageId && <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-bold text-red-600"><X className="h-3.5 w-3.5" />Hapus</button>}</div></div>
    {imageId && <Image src={`/api/tryouts/images/${imageId}`} alt={`Pratinjau ${label.toLowerCase()}`} width={960} height={640} unoptimized className="mt-3 max-h-64 w-full rounded-lg border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}
  </div>
}

function TryoutQuestionPreview({ question }: { question: TryoutExamInput['content'][number]['questions'][number] }) {
  const correctAnswer = question.questionType === 'single_correct'
    ? question.options.find((option) => option.isCorrect)?.label
    : null

  return <div className="mb-3 min-w-0 rounded-xl border border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-f8fbff)] p-4 sm:p-5">
    <p className="text-xs font-bold uppercase tracking-wide text-brand-700">Pratinjau soal</p>
    <div className="mt-3 min-w-0 break-words text-base font-normal leading-7 text-[color:var(--hx-173052)]"><TryoutFormattedText text={question.prompt.trim() ? question.prompt : 'Pertanyaan belum diisi.'} /></div>
    {question.questionImageId && <Image src={`/api/tryouts/images/${question.questionImageId}`} alt="Gambar soal" width={960} height={640} unoptimized className="mt-4 max-h-80 w-full rounded-xl border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}
    <div className="mt-4 space-y-2">{question.options.map((option, index) => {
      const correct = question.questionType === 'single_correct' && option.isCorrect
      const isWeighted = question.questionType === 'weighted_choice'
      return <div key={option.id} className={`flex items-start gap-3 rounded-xl border px-3 py-3 text-sm ${correct ? 'border-emerald-300 bg-emerald-50' : 'border-[color:var(--hx-dce7f5)] bg-white'}`}>
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${correct ? 'bg-emerald-600 text-white' : 'bg-[color:var(--hx-edf4ff)] text-brand-700'}`}>{String.fromCharCode(65 + index)}</span>
        <div className="min-w-0 flex-1 pt-0.5 font-normal leading-6 text-[color:var(--hx-304967)]"><TryoutFormattedText text={option.label.trim() || `Pilihan ${index + 1} belum diisi.`} /></div>
        {correct && <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-700"><CheckCircle2 className="h-4 w-4" />Benar</span>}
        {isWeighted && option.scoreValue !== null && option.scoreValue !== undefined && <span className="inline-flex shrink-0 items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">Poin: {option.scoreValue}</span>}
      </div>
    })}</div>
    <div className="mt-5 border-t border-[color:var(--hx-dce7f5)] pt-4 text-sm leading-6 text-[color:var(--hx-405778)]">
      <p className="font-bold text-[color:var(--hx-173052)]">Pembahasan setelah selesai</p>
      {correctAnswer && <div className="mt-2"><strong>Jawaban benar:</strong><TryoutFormattedText text={correctAnswer} /></div>}
      <div className="mt-2 rounded-xl bg-white p-4"><TryoutFormattedText text={question.explanation.trim() ? question.explanation : 'Pembahasan belum diisi.'} justify />{question.explanationImageId && <Image src={`/api/tryouts/images/${question.explanationImageId}`} alt="Gambar pembahasan" width={960} height={640} unoptimized className="mt-3 max-h-80 w-full rounded-lg border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}</div>
    </div>
  </div>
}

export function TryoutAdminPanel({ initialExams, initialQuestionBank }: { initialExams: AdminTryoutExam[]; initialQuestionBank: AdminQuestionBankItem[] }) {
  const router = useRouter()
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [draft, setDraft] = React.useState<TryoutExamInput>(blankDraft)
  const [slugEdited, setSlugEdited] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [uploadingImage, setUploadingImage] = React.useState<string | null>(null)
  const [message, setMessage] = React.useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [pendingDelete, setPendingDelete] = React.useState<AdminTryoutExam | null>(null)
  const [bankSelections, setBankSelections] = React.useState<Record<string, string>>({})
  const [collapsedQuestionIds, setCollapsedQuestionIds] = React.useState<Set<string>>(() => new Set())
  const [previewQuestionId, setPreviewQuestionId] = React.useState<string | null>(null)
  const [questionErrors, setQuestionErrors] = React.useState<Record<string, string>>({})
  const [savingQuestionId, setSavingQuestionId] = React.useState<string | null>(null)
  const [savedQuestionIds, setSavedQuestionIds] = React.useState<Set<string>>(() => new Set())
  const draggingQuestion = React.useRef<{ sectionId: string; questionId: string } | null>(null)
  const questionRefs = React.useRef<Record<string, HTMLElement | null>>({})
  const [dragOverQuestionId, setDragOverQuestionId] = React.useState<string | null>(null)

  // SKD CPNS states
  const [skdTopicFilter, setSkdTopicFilter] = React.useState<'all' | 'twk' | 'tiu' | 'tkp'>('all')
  const [skdSubtopicFilter, setSkdSubtopicFilter] = React.useState<string>('all')
  const [bankSubtopicFilter, setBankSubtopicFilter] = React.useState<string>('all')
  const [selectedQuestionIds, setSelectedQuestionIds] = React.useState<Set<string>>(() => new Set())
  const [bulkSubtopicSelection, setBulkSubtopicSelection] = React.useState<string>('')
  const [skdDurationManuallyEdited, setSkdDurationManuallyEdited] = React.useState(false)
  const [highlightedQuestionId, setHighlightedQuestionId] = React.useState<string | null>(null)
  const highlightTimeoutRef = React.useRef<number | null>(null)
  const [importModalOpen, setImportModalOpen] = React.useState(false)
  const [importInputMethod, setImportInputMethod] = React.useState<'paste' | 'file'>('paste')
  const [importText, setImportText] = React.useState('')
  const [importMode, setImportMode] = React.useState<'append' | 'replace'>('append')
  const [importParsed, setImportParsed] = React.useState<SkdImportResult | null>(null)

  React.useEffect(() => () => {
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current)
    }
  }, [])

  const questionCount = draft.content.reduce((total, section) => total + section.questions.length, 0)
  const sectionless = draft.content.length === 1 && draft.content[0]?.sectionless === true
  const totalSectionDuration = getTryoutTotalDuration(draft.content)
  const totalBreakDuration = draft.content.slice(0, -1).reduce((total, section) => total + section.breakDurationMinutes, 0)
  const isCpnsCategory = draft.category === 'Persiapan CPNS'
  const isSkdProfile = isCpnsCategory || draft.scoringConfig?.profile === 'skd_cpns'
  const editingExam = editingId ? initialExams.find((item) => item.id === editingId) ?? null : null
  const editingRankedCount = editingExam?.rankedAttemptCount ?? 0
  const editingAttemptCount = editingExam?.attemptCount ?? editingRankedCount
  const isSimulationScheduleLocked = editingRankedCount > 0
  const isPracticeWithAttempts = editingExam?.mode === 'practice' && editingAttemptCount > 0

  const resolvedSkdPackage = React.useMemo(
    () => (isSkdProfile ? resolveSkdPackageType(draft.scoringConfig, draft.content) : null),
    [isSkdProfile, draft.scoringConfig, draft.content],
  )
  const skdPackageType: SkdPackageType = resolvedSkdPackage?.packageType ?? 'full'
  const skdSelectedTopics: SkdTopicSlug[] = resolvedSkdPackage?.topics ?? [...SKD_TOPIC_ORDER]

  const skdReadiness = React.useMemo(() => {
    if (!isSkdProfile) return null
    return computeSkdReadiness(
      draft,
      draft.scoringConfig ?? createSkdScoringConfig({ packageType: skdPackageType, topics: skdSelectedTopics }),
    )
  }, [isSkdProfile, draft, skdPackageType, skdSelectedTopics])

  const skdTopicCounts = React.useMemo(() => {
    const counts = { twk: 0, tiu: 0, tkp: 0 }
    if (!isSkdProfile) return counts
    draft.content.forEach((sec) => {
      sec.questions.forEach((q) => {
        const t = (q.topicSlug || sec.topicSlug) as keyof typeof counts
        if (counts[t] !== undefined) counts[t]++
      })
    })
    return counts
  }, [isSkdProfile, draft.content])

  const subtopicCountsInDraft = React.useMemo(() => {
    const counts: Record<string, number> = { __unlabeled__: 0 }
    if (!isSkdProfile) return counts
    draft.content.forEach((sec) => {
      sec.questions.forEach((q) => {
        if (!q.subtopicSlug) {
          counts.__unlabeled__ = (counts.__unlabeled__ || 0) + 1
        } else {
          counts[q.subtopicSlug] = (counts[q.subtopicSlug] || 0) + 1
        }
      })
    })
    return counts
  }, [isSkdProfile, draft.content])

  function handleTopicFilterChange(filterKey: 'all' | 'twk' | 'tiu' | 'tkp') {
    setSkdTopicFilter(filterKey)
    if (filterKey !== 'all' && skdSubtopicFilter !== 'all' && skdSubtopicFilter !== '__unlabeled__') {
      const sub = findSubtopic(skdSubtopicFilter)
      if (sub && sub.topicSlug !== filterKey) {
        setSkdSubtopicFilter('all')
      }
    }
  }

  function update(mutator: (next: TryoutExamInput) => void) {
    setDraft((current) => { const next = clone(current); mutator(next); return next })
    setSavedQuestionIds(new Set())
  }

  function alignQuestionsToSection(section: TryoutExamInput['content'][number], topicSlug: string) {
    section.questions.forEach((question) => {
      const sharedQuestion = initialQuestionBank.find((item) => item.id === question.id)
      const usedByAnotherModule = sharedQuestion?.linkedExamIds.some((examId) => examId !== editingId) ?? false
      if (question.topicSlug !== topicSlug && usedByAnotherModule) {
        question.id = newId()
        question.options.forEach((option) => { option.id = newId() })
      }
      question.topicSlug = topicSlug
    })
  }

  const availableTopics = getTryoutTopics(draft.category)

  function clearTransientEditorState() {
    setCollapsedQuestionIds(new Set())
    setPreviewQuestionId(null)
    setQuestionErrors({})
    setSavedQuestionIds(new Set())
    setSkdTopicFilter('all')
    setSkdSubtopicFilter('all')
    setSelectedQuestionIds(new Set())
    setBulkSubtopicSelection('')
    setSkdDurationManuallyEdited(false)
    setHighlightedQuestionId(null)
  }

  function syncTopicDurationIfAuto(next: TryoutExamInput, forceDefault = false) {
    if (!(next.category === 'Persiapan CPNS' || next.scoringConfig?.profile === 'skd_cpns')) return
    if (resolveSkdPackageType(next.scoringConfig, next.content).packageType !== 'topic') return
    if (!forceDefault && skdDurationManuallyEdited) return
    const total = next.content.reduce((sum, sec) => sum + sec.questions.length, 0)
    const dur = getDefaultTopicDurationMinutes(total)
    next.durationMinutes = dur
    if (next.content[0]) next.content[0].durationMinutes = dur
  }

  function reset() {
    setEditingId(null)
    setDraft(blankDraft())
    clearTransientEditorState()
    setSlugEdited(false)
    setMessage(null)
  }

  function edit(exam: AdminTryoutExam) {
    setEditingId(exam.id)
    const rawDraft: TryoutExamInput = {
      title: exam.title, slug: exam.slug, description: exam.description, category: exam.category,
      instructions: exam.instructions, accessType: exam.accessType, creditPrice: exam.creditPrice,
      discountCreditPrice: exam.discountCreditPrice, discountStartsAt: exam.discountStartsAt, discountEndsAt: exam.discountEndsAt,
      mode: exam.mode, simulationOpensAt: exam.simulationOpensAt, simulationClosesAt: exam.simulationClosesAt,
      durationMinutes: exam.durationMinutes, passingScore: exam.passingScore, scoringConfig: exam.scoringConfig, attemptLimit: exam.attemptLimit, shuffleQuestions: exam.shuffleQuestions,
      status: exam.status, content: clone(exam.content),
    }
    const nextDraft = rawDraft.category === 'Persiapan CPNS' ? normalizeSkdExamInput(rawDraft) : rawDraft
    setDraft(nextDraft)
    setCollapsedQuestionIds(new Set(nextDraft.content.flatMap((section) => section.questions.map((question) => question.id))))
    setPreviewQuestionId(null)
    setQuestionErrors({})
    setSavedQuestionIds(new Set())
    setSkdTopicFilter('all')
    setSkdSubtopicFilter('all')
    setSelectedQuestionIds(new Set())
    setBulkSubtopicSelection('')
    setHighlightedQuestionId(null)
    const nextIsSkd = nextDraft.category === 'Persiapan CPNS' || nextDraft.scoringConfig?.profile === 'skd_cpns'
    if (nextIsSkd) {
      const resolved = resolveSkdPackageType(nextDraft.scoringConfig, nextDraft.content)
      const count = nextDraft.content.reduce((total, section) => total + section.questions.length, 0)
      setSkdDurationManuallyEdited(
        resolved.packageType === 'topic' && nextDraft.durationMinutes !== getDefaultTopicDurationMinutes(count),
      )
    } else {
      setSkdDurationManuallyEdited(false)
    }
    setSlugEdited(true)
    setMessage(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveQuestion(sectionIndex: number, questionIndex: number) {
    if (loading || savingQuestionId) return
    const section = draft.content[sectionIndex]
    const question = section?.questions[questionIndex]
    if (!section || !question) return
    const parsed = TryoutQuestionSchema.safeParse(question)
    if (!parsed.success) {
      setQuestionErrors((current) => ({ ...current, [question.id]: parsed.error.issues[0]?.message ?? 'Periksa isi soal.' }))
      return
    }
    const savedInput = TryoutQuestionSaveSchema.safeParse({
      section: Object.fromEntries(Object.entries(section).filter(([key]) => key !== 'questions')),
      sectionIndex,
      questionIndex,
      question: parsed.data,
    })
    if (!savedInput.success) {
      setQuestionErrors((current) => ({ ...current, [question.id]: savedInput.error.issues[0]?.message ?? 'Periksa section soal.' }))
      return
    }
    const bankQuestion = initialQuestionBank.find((item) => item.id === question.id)
    if (!editingId && bankQuestion?.linkedExamIds.length && (
      bankQuestion.topicSlug !== question.topicSlug || bankQuestion.questionType !== question.questionType
      || bankQuestion.prompt !== question.prompt || bankQuestion.explanation !== question.explanation
      || (bankQuestion.questionImageId ?? null) !== (question.questionImageId ?? null)
      || (bankQuestion.explanationImageId ?? null) !== (question.explanationImageId ?? null)
      || JSON.stringify(bankQuestion.options) !== JSON.stringify(question.options)
    )) {
      setQuestionErrors((current) => ({ ...current, [question.id]: 'Soal bank digunakan modul lain. Klik “Jadikan salinan untuk diedit” sebelum menyimpan perubahan.' }))
      return
    }
    setSavingQuestionId(question.id)
    setQuestionErrors((current) => { const next = { ...current }; delete next[question.id]; return next })
    try {
      let response: Response
      if (editingId) {
        response = await fetch(`/api/admin/tryouts/${editingId}/questions`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(savedInput.data),
        })
      } else {
        let payload = clone(draft)
        payload.status = 'draft'
        const sectionMeta = {
          ...savedInput.data.section,
          durationMinutes: isSkdProfile ? draft.durationMinutes : savedInput.data.section.durationMinutes,
        }
        payload.content = [{ ...sectionMeta, breakDurationMinutes: 0, questions: [savedInput.data.question] }]
        payload.durationMinutes = getTryoutTotalDuration(payload.content)
        if (payload.category === 'Persiapan CPNS') {
          payload = normalizeSkdExamInput(payload)
        }
        const checked = TryoutExamInputSchema.safeParse(payload)
        if (!checked.success) {
          const issue = checked.error.issues[0]
          const field = String(issue?.path[0] ?? 'modul')
          throw new Error(`Lengkapi ${field === 'title' ? 'judul modul' : field === 'description' ? 'deskripsi modul' : field === 'slug' ? 'slug modul' : field === 'instructions' ? 'petunjuk modul' : field} sebelum menyimpan soal pertama. ${issue?.message ?? ''}`)
        }
        response = await fetch('/api/admin/tryouts', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(checked.data),
        })
      }
      const body = await response.json().catch(() => null)
      if (!response.ok || !body?.exam?.id) throw new Error(body?.error ?? 'Soal gagal disimpan.')
      if (!editingId) setEditingId(body.exam.id)
      setCollapsedQuestionIds((current) => new Set(current).add(question.id))
      setSavedQuestionIds((current) => new Set(current).add(question.id))
      setMessage({ type: 'success', text: 'Soal tersimpan di modul. Perubahan pengaturan modul lainnya tetap perlu disimpan melalui Simpan Modul.' })
      router.refresh()
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          questionRefs.current[question.id]?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
        })
      })
    } catch (error) {
      setQuestionErrors((current) => ({ ...current, [question.id]: error instanceof Error ? error.message : 'Soal gagal disimpan.' }))
    } finally {
      setSavingQuestionId(null)
    }
  }

  function changeCategory(category: TryoutExamInput['category']) {
    const topics = getTryoutTopics(category)
    setDraft((current) => applyCategoryChangeToDraft(current, category, topics, alignQuestionsToSection))
    setSavedQuestionIds(new Set())
    setSkdTopicFilter('all')
    setSkdSubtopicFilter('all')
    setSelectedQuestionIds(new Set())
    setBulkSubtopicSelection('')
    setSkdDurationManuallyEdited(false)
    setHighlightedQuestionId(null)
  }

  function changeScoringProfile(profile: 'standard' | 'skd_cpns') {
    if (profile === 'skd_cpns' && draft.content.length > 1) {
      if (!window.confirm('Mode SKD CPNS menggunakan satu timer untuk seluruh soal. Semua section akan digabung menjadi satu daftar tanpa meratakan materi tiap soal. Lanjutkan?')) {
        return
      }
    }
    setSkdDurationManuallyEdited(false)
    update((next) => {
      if (profile === 'standard') {
        next.scoringConfig = null
      } else {
        next.scoringConfig = createSkdScoringConfig({ packageType: 'full' })
        const locked = applySkdSectionlessLock(next)
        next.content = locked.content
        next.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
        if (next.content[0]) next.content[0].durationMinutes = SKD_DEFAULT_DURATION_MINUTES
      }
    })
  }

  function changeSkdPackageType(nextType: SkdPackageType) {
    if (nextType === skdPackageType) return
    setSkdDurationManuallyEdited(false)
    let nextFilterTopics: SkdTopicSlug[] = [...SKD_TOPIC_ORDER]
    update((next) => {
      const locked = applySkdSectionlessLock(next)
      next.content = locked.content
      const first = next.content[0]
      if (nextType === 'full') {
        next.scoringConfig = createSkdScoringConfig({ packageType: 'full' })
        next.passingScore = 0
        next.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
        if (first) {
          first.sectionless = true
          first.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
          first.breakDurationMinutes = 0
        }
        if (next.description.trim() === '' || next.description.trim() === SKD_TOPIC_DEFAULT_DESCRIPTION) {
          next.description = SKD_DEFAULT_DESCRIPTION
        }
        if (next.instructions.trim() === '' || next.instructions.trim() === SKD_TOPIC_DEFAULT_INSTRUCTIONS) {
          next.instructions = SKD_DEFAULT_INSTRUCTIONS
        }
      } else {
        const currentQuestions = next.content.flatMap((sec) => sec.questions)
        const nonBlankTopics = Array.from(new Set(
          currentQuestions
            .filter((q) => !isBlankTryoutQuestion(q))
            .map((q) => q.topicSlug)
            .filter((slug): slug is SkdTopicSlug => slug === 'twk' || slug === 'tiu' || slug === 'tkp'),
        ))
        const initialTopics: SkdTopicSlug[] = nonBlankTopics.length > 0 && nonBlankTopics.length < 3
          ? SKD_TOPIC_ORDER.filter((slug) => nonBlankTopics.includes(slug))
          : ['twk']
        nextFilterTopics = initialTopics
        next.scoringConfig = createSkdScoringConfig({ packageType: 'topic', topics: initialTopics })
        next.passingScore = 0
        const dur = getDefaultTopicDurationMinutes(currentQuestions.length)
        next.durationMinutes = dur
        if (first) {
          first.sectionless = true
          first.durationMinutes = dur
          first.breakDurationMinutes = 0
          first.topicSlug = initialTopics[0] ?? 'twk'
        }
        if (next.description.trim() === '' || next.description.trim() === SKD_DEFAULT_DESCRIPTION) {
          next.description = SKD_TOPIC_DEFAULT_DESCRIPTION
        }
        if (next.instructions.trim() === '' || next.instructions.trim() === SKD_DEFAULT_INSTRUCTIONS) {
          next.instructions = SKD_TOPIC_DEFAULT_INSTRUCTIONS
        }
      }
    })
    if (nextType === 'topic' && skdTopicFilter !== 'all' && !nextFilterTopics.includes(skdTopicFilter)) {
      setSkdTopicFilter('all')
    }
  }

  function toggleSkdTopic(slug: SkdTopicSlug, checked: boolean) {
    const nextSet = new Set(skdSelectedTopics)
    if (checked) nextSet.add(slug)
    else nextSet.delete(slug)
    const nextTopics = SKD_TOPIC_ORDER.filter((item) => nextSet.has(item))
    update((next) => {
      next.scoringConfig = createSkdScoringConfig({ packageType: 'topic', topics: nextTopics })
      next.passingScore = 0
      const first = next.content[0]
      if (first) {
        if (nextTopics.length > 0) {
          first.topicSlug = nextTopics[0]!
          if (
            first.questions.length === 1
            && isBlankTryoutQuestion(first.questions[0]!)
            && !nextTopics.includes(first.questions[0]!.topicSlug as SkdTopicSlug)
          ) {
            first.questions[0] = convertQuestionTopic(first.questions[0]!, nextTopics[0]!)
          }
        }
      }
    })
    if (skdTopicFilter !== 'all' && !nextTopics.includes(skdTopicFilter)) {
      setSkdTopicFilter('all')
    }
  }

  function changeSectionTopic(sectionIndex: number, topicSlug: string) {
    const topic = availableTopics.find((item) => item.slug === topicSlug)
    if (!topic) return
    update((next) => {
      const section = next.content[sectionIndex]!
      section.topicSlug = topic.slug
      section.title = topic.name
      alignQuestionsToSection(section, topic.slug)
    })
  }

  function changeQuestionTopic(sectionIndex: number, questionIndex: number, topicSlug: string) {
    if (!availableTopics.some((topic) => topic.slug === topicSlug)) return
    update((next) => {
      const question = next.content[sectionIndex]!.questions[questionIndex]!
      const sharedQuestion = initialQuestionBank.find((item) => item.id === question.id)
      if (question.topicSlug !== topicSlug && sharedQuestion?.linkedExamIds.some((examId) => examId !== editingId)) {
        question.id = newId()
        question.options.forEach((option) => { option.id = newId() })
      }
      question.topicSlug = topicSlug
    })
  }

  function handleSkdTopicChange(sectionIndex: number, questionIndex: number, topic: 'twk' | 'tiu' | 'tkp') {
    update((next) => {
      const target = next.content[sectionIndex]!.questions[questionIndex]!
      next.content[sectionIndex]!.questions[questionIndex] = convertQuestionTopic(target, topic)
    })
  }

  function autoFillTkpPoints(sectionIndex: number, questionIndex: number) {
    update((next) => {
      const target = next.content[sectionIndex]!.questions[questionIndex]!
      target.options.forEach((opt, idx) => {
        opt.scoreValue = Math.max(1, 5 - idx)
        opt.isCorrect = false
      })
    })
  }

  function changeSectionMode(withoutSections: boolean) {
    if (withoutSections === sectionless) return
    if (withoutSections && getTryoutTotalDuration(draft.content) > 300) { setMessage({ type: 'error', text: 'Durasi gabungan melebihi 300 menit. Kurangi durasi section terlebih dahulu.' }); return }
    if (withoutSections && draft.content.length > 1 && !window.confirm('Semua soal akan digabung menjadi satu daftar. Durasi section dijumlahkan dan jeda dihapus. Lanjutkan?')) return
    if (!withoutSections && new Set(draft.content[0]?.questions.map((question) => question.topicSlug)).size > 1 && !window.confirm('Mode section akan diaktifkan. Topik soal tetap dipertahankan; sesuaikan topik setiap soal sebelum publikasi. Lanjutkan?')) return
    update((next) => {
      const first = next.content[0]!
      if (withoutSections) {
        first.questions = next.content.flatMap((section) => section.questions)
        first.durationMinutes = getTryoutTotalDuration(next.content)
        first.breakDurationMinutes = 0
        first.title = 'Soal Tryout'
        first.description = ''
        first.sectionless = true
        next.content = [first]
      } else {
        first.sectionless = false
        first.title = getTryoutTopics(next.category).find((topic) => topic.slug === first.topicSlug)?.name ?? 'Section'
      }
    })
  }


  function changeAccessType(accessType: TryoutExamInput['accessType']) {
    update((next) => {
      next.accessType = accessType
      if (accessType === 'free') {
        next.creditPrice = 0
        next.discountCreditPrice = null
        next.discountStartsAt = null
        next.discountEndsAt = null
      } else if (next.creditPrice === 0) {
        next.creditPrice = 2
      }
    })
  }

  function togglePromotion(enabled: boolean) {
    update((next) => {
      if (!enabled) {
        next.discountCreditPrice = null
        next.discountStartsAt = null
        next.discountEndsAt = null
        return
      }
      const startsAt = new Date()
      const endsAt = new Date(startsAt.getTime() + 7 * 24 * 60 * 60 * 1000)
      next.discountCreditPrice = Math.max(0, next.creditPrice - 1)
      next.discountStartsAt = startsAt.toISOString()
      next.discountEndsAt = endsAt.toISOString()
    })
  }

  function addSection() {
    if (sectionless) return
    update((next) => {
      const usedTopics = new Set(next.content.map((section) => section.topicSlug))
      const topic = getTryoutTopics(next.category).find((item) => !usedTopics.has(item.slug)) ?? getTryoutTopics(next.category)[0]!
      next.content.push({ id: newId(), topicSlug: topic.slug, title: topic.name, description: '', durationMinutes: 30, breakDurationMinutes: 0, questions: [{ id: newId(), topicSlug: topic.slug, questionType: 'single_correct', prompt: '', explanation: '', options: [{ id: newId(), label: '', isCorrect: true }, { id: newId(), label: '', isCorrect: false }] }] })
    })
  }

  function addQuestion(sectionIndex: number) {
    update((next) => {
      const section = next.content[sectionIndex]!
      if (isSkdProfile) {
        const lastQ = section.questions[section.questions.length - 1]
        const fallbackTopic = (
          lastQ?.topicSlug
          && (skdPackageType === 'full' || skdSelectedTopics.includes(lastQ.topicSlug as SkdTopicSlug))
        )
          ? lastQ.topicSlug
          : (skdSelectedTopics[0] ?? 'twk')
        const topicSlug = skdTopicFilter !== 'all' ? skdTopicFilter : fallbackTopic
        const inheritedSubtopic = inheritSubtopic(lastQ, topicSlug)
        const isTkp = topicSlug === 'tkp'
        section.questions.push({
          id: newId(),
          topicSlug,
          subtopicSlug: inheritedSubtopic,
          questionType: isTkp ? 'weighted_choice' : 'single_correct',
          prompt: '',
          explanation: '',
          options: [
            { id: newId(), label: '', isCorrect: !isTkp, scoreValue: isTkp ? 5 : null },
            { id: newId(), label: '', isCorrect: false, scoreValue: isTkp ? 4 : null },
            { id: newId(), label: '', isCorrect: false, scoreValue: isTkp ? 3 : null },
            { id: newId(), label: '', isCorrect: false, scoreValue: isTkp ? 2 : null },
            { id: newId(), label: '', isCorrect: false, scoreValue: isTkp ? 1 : null },
          ],
        })
        syncTopicDurationIfAuto(next)
      } else {
        section.questions.push({
          id: newId(),
          topicSlug: section.topicSlug,
          questionType: 'single_correct',
          prompt: '',
          explanation: '',
          options: [{ id: newId(), label: '', isCorrect: true }, { id: newId(), label: '', isCorrect: false }],
        })
      }
    })
  }

  function moveQuestion(sectionIndex: number, fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return
    update((next) => {
      const questions = next.content[sectionIndex]?.questions
      if (!questions || fromIndex < 0 || toIndex < 0 || fromIndex >= questions.length || toIndex >= questions.length) return
      const [moved] = questions.splice(fromIndex, 1)
      questions.splice(toIndex, 0, moved!)
    })
  }

  function dropQuestion(sectionIndex: number, targetQuestionId: string) {
    const source = draggingQuestion.current
    draggingQuestion.current = null
    setDragOverQuestionId(null)
    const section = draft.content[sectionIndex]
    if (!source || !section || source.sectionId !== section.id) return
    const fromIndex = section.questions.findIndex((question) => question.id === source.questionId)
    const toIndex = section.questions.findIndex((question) => question.id === targetQuestionId)
    moveQuestion(sectionIndex, fromIndex, toIndex)
  }

  function addQuestionFromBank(sectionIndex: number) {
    const section = draft.content[sectionIndex]
    if (!section) return
    const questionId = bankSelections[section.id]
    const bankQuestion = initialQuestionBank.find((question) => question.id === questionId)
    if (!bankQuestion) return
    if (draft.content.some((item) => item.questions.some((question) => question.id === bankQuestion.id))) {
      setMessage({ type: 'error', text: 'Soal tersebut sudah digunakan dalam paket ini.' })
      return
    }
    update((next) => {
      const { topicName: _topicName, linkedExamIds: _linkedExamIds, ...question } = bankQuestion
      next.content[sectionIndex]!.questions.push(clone(question))
      syncTopicDurationIfAuto(next)
    })
    setBankSelections((current) => ({ ...current, [section.id]: '' }))
    setMessage({ type: 'success', text: 'Soal dari bank ditambahkan. Soal yang sama dapat digunakan tanpa diduplikasi.' })
  }

  function copySharedQuestion(sectionIndex: number, questionIndex: number) {
    update((next) => {
      const question = next.content[sectionIndex]!.questions[questionIndex]!
      question.id = newId()
      question.options.forEach((option) => { option.id = newId() })
    })
    setMessage({ type: 'success', text: 'Salinan mandiri dibuat. Perubahan berikutnya hanya berlaku pada paket ini.' })
  }

  function addOption(sectionIndex: number, questionIndex: number) {
    update((next) => {
      const question = next.content[sectionIndex]!.questions[questionIndex]!
      if (question.options.length < 6) question.options.push({
        id: newId(),
        label: '',
        isCorrect: false,
        scoreValue: question.questionType === 'single_correct' ? null : 1,
      })
    })
  }

  function moveSection(index: number, direction: -1 | 1) {
    update((next) => { const target = index + direction; if (target < 0 || target >= next.content.length) return; [next.content[index], next.content[target]] = [next.content[target]!, next.content[index]!] })
  }

  async function uploadImage(file: File, sectionIndex: number, questionIndex: number, field: 'questionImageId' | 'explanationImageId') {
    const uploadKey = `${sectionIndex}-${questionIndex}-${field}`
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setMessage({ type: 'error', text: 'Format gambar harus JPG, PNG, atau WebP.' }); return }
    if (file.size > 5 * 1024 * 1024) { setMessage({ type: 'error', text: 'Ukuran gambar maksimal 5 MB.' }); return }
    setUploadingImage(uploadKey); setMessage(null)
    try {
      const form = new FormData(); form.append('image', file)
      const response = await fetch('/api/admin/tryouts/images', { method: 'POST', body: form })
      const body = await response.json().catch(() => null)
      if (!response.ok || !body?.imageId) throw new Error(body?.error ?? 'Gambar gagal diunggah.')
      update((next) => { next.content[sectionIndex]!.questions[questionIndex]![field] = body.imageId })
      setMessage({ type: 'success', text: 'Gambar berhasil diunggah. Simpan tryout untuk menerapkan perubahan.' })
    } catch (error) { setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Gambar gagal diunggah.' }) }
    finally { setUploadingImage(null) }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault(); if (loading || savingQuestionId) return

    if (draft.mode === 'simulation') {
      if (isPracticeWithAttempts) {
        setMessage({ type: 'error', text: 'Modul ini sudah pernah dikerjakan. Buat modul baru untuk simulasi.' })
        return
      }
      if (!draft.simulationOpensAt || !draft.simulationClosesAt) {
        setMessage({ type: 'error', text: 'Waktu buka dan waktu tutup simulasi wajib diisi.' })
        return
      }
      if (new Date(draft.simulationClosesAt) <= new Date(draft.simulationOpensAt)) {
        setMessage({ type: 'error', text: 'Waktu tutup simulasi harus setelah waktu buka.' })
        return
      }
      if (isSimulationScheduleLocked && editingExam?.simulationClosesAt && new Date(draft.simulationClosesAt) < new Date(editingExam.simulationClosesAt)) {
        setMessage({ type: 'error', text: 'Waktu tutup simulasi hanya boleh diperpanjang setelah ada peserta.' })
        return
      }
    }

    if (draft.status === 'published' && isSkdProfile && skdReadiness && !skdReadiness.ready) {
      setMessage({
        type: 'error',
        text: `Tryout SKD belum dapat dipublikasikan (${skdReadiness.required[0]?.message || 'Periksa syarat kesiapan publikasi'}). Anda dapat menyimpannya sebagai draft terlebih dahulu.`,
      })
      return
    }

    setLoading(true); setMessage(null)
    try {
      let payload = clone(draft)
      if (isSkdProfile && payload.content[0]) {
        payload.content[0].durationMinutes = payload.durationMinutes
      }
      payload.durationMinutes = getTryoutTotalDuration(payload.content)
      if (payload.content.length > 0) payload.content[payload.content.length - 1]!.breakDurationMinutes = 0
      if (payload.category === 'Persiapan CPNS') {
        payload = normalizeSkdExamInput(payload)
      }
      if (payload.mode === 'practice') {
        payload.simulationOpensAt = null
        payload.simulationClosesAt = null
      }
      const response = await fetch(editingId ? `/api/admin/tryouts/${editingId}` : '/api/admin/tryouts', { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Tryout gagal disimpan.')
      setMessage({ type: 'success', text: draft.status === 'published' ? 'Tryout tersimpan dan sudah publik.' : 'Draft tryout berhasil disimpan.' })
      setEditingId(null); setDraft(blankDraft()); clearTransientEditorState(); setSlugEdited(false); router.refresh()
    } catch (error) { setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Tryout gagal disimpan.' }) }
    finally { setLoading(false) }
  }

  async function remove() {
    if (!pendingDelete) return
    setLoading(true)
    try {
      const response = await fetch(`/api/admin/tryouts/${pendingDelete.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Tryout gagal dihapus.')
      if (editingId === pendingDelete.id) reset()
      setPendingDelete(null); setMessage({ type: 'success', text: 'Tryout berhasil dihapus.' }); router.refresh()
    } catch (error) { setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Tryout gagal dihapus.' }) }
    finally { setLoading(false) }
  }

  function jumpToQuestion(soalId: string) {
    for (const section of draft.content) {
      const q = section.questions.find((item) => item.id === soalId)
      if (q) {
        if (skdTopicFilter !== 'all' && q.topicSlug !== skdTopicFilter) {
          setSkdTopicFilter('all')
        }
        if (skdSubtopicFilter !== 'all') {
          const matchesSub = skdSubtopicFilter === '__unlabeled__'
            ? !q.subtopicSlug
            : q.subtopicSlug === skdSubtopicFilter
          if (!matchesSub) {
            setSkdSubtopicFilter('all')
          }
        }
        break
      }
    }
    setCollapsedQuestionIds((prev) => {
      const next = new Set(prev)
      next.delete(soalId)
      return next
    })
    setHighlightedQuestionId(soalId)
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current)
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedQuestionId((current) => (current === soalId ? null : current))
    }, 2600)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        questionRefs.current[soalId]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    })
  }

  function getQuestionBadge(question: TryoutExamInput['content'][number]['questions'][number]) {
    if (!isSkdProfile) return null
    const isPromptEmpty = !question.prompt.trim()
    const isOptionCountWrong = question.options.length !== 5
    const hasEmptyOption = question.options.some((o) => !o.label.trim())
    let typeProblem = false
    if (question.questionType === 'single_correct') {
      typeProblem = question.options.filter((o) => o.isCorrect).length !== 1
    } else if (question.questionType === 'weighted_choice') {
      const vals = question.options.map((o) => o.scoreValue ?? 0)
      typeProblem = vals.some((v) => v < 1 || v > 5) || new Set(vals).size !== 5
    }

    if (isPromptEmpty || isOptionCountWrong || hasEmptyOption || typeProblem) {
      return <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">Ada masalah</span>
    }
    return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">Lengkap</span>
  }

  function downloadCsvTemplate() {
    const csv = generateSkdCsvTemplate()
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'templat_soal_skd_cpns.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  function handleImportTextChange(text: string) {
    setImportText(text)
    if (!text.trim()) {
      setImportParsed(null)
      return
    }
    const existing = draft.content[0]?.questions
    const res = parseSkdImport(text, importMode === 'replace' ? undefined : existing)
    setImportParsed(res)
  }

  function handleImportFile(file: File) {
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      if (content) {
        setImportText(content)
        const existing = draft.content[0]?.questions
        const res = parseSkdImport(content, importMode === 'replace' ? undefined : existing)
        setImportParsed(res)
      }
    }
    reader.readAsText(file)
  }

  function applyImport() {
    if (!importParsed || !importParsed.valid || importParsed.questions.length === 0) return
    if (importMode === 'replace' && draft.content[0]?.questions.length && !window.confirm('Semua soal yang ada saat ini akan digantikan oleh soal hasil impor. Lanjutkan?')) {
      return
    }

    update((next) => {
      if (next.content.length === 0) {
        next.content = [{
          id: newId(),
          sectionless: true,
          topicSlug: 'twk',
          title: 'Soal Tryout',
          description: '',
          durationMinutes: 100,
          breakDurationMinutes: 0,
          questions: [],
        }]
      }
      const first = next.content[0]!
      first.sectionless = true
      if (importMode === 'replace') {
        first.questions = importParsed.questions
      } else if (first.questions.length === 1 && isBlankTryoutQuestion(first.questions[0]!)) {
        first.questions = [...importParsed.questions]
      } else {
        first.questions.push(...importParsed.questions)
      }
      syncTopicDurationIfAuto(next)
      setCollapsedQuestionIds(new Set(first.questions.map((q) => q.id)))
    })

    setImportModalOpen(false)
    setImportText('')
    setImportParsed(null)
    setMessage({
      type: 'success',
      text: `Berhasil mengimpor ${importParsed.questions.length} butir soal SKD. Periksa kesiapan publish dan simpan modul.`,
    })
  }

  return <>
    {message && <div className={`rounded-xl border px-4 py-3 text-sm ${message.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{message.text}</div>}
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <form onSubmit={save} className="min-w-0 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><BookOpenCheck className="h-5 w-5" /></span>
            <div>
              <h2 className="font-bold text-[color:var(--hx-091b4a)]">{editingId ? 'Edit modul tryout' : 'Buat modul tryout baru'}</h2>
              <p className="text-xs text-[color:var(--hx-607ca7)]">{sectionless ? 'Tanpa section' : `${draft.content.length} section`} · {questionCount} soal</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const hasData = Boolean(draft.title || questionCount > 1)
                if (hasData && !window.confirm('Preset akan mengisi konfigurasi Simulasi Lengkap SKD CPNS (100 menit, paket Full, ambang 65/80/166 & kumulatif 311, poin benar 5). Lanjutkan?')) {
                  return
                }
                const preset = createSkdPresetDraft()
                setDraft(preset)
                clearTransientEditorState()
                setEditingId(null)
                setSlugEdited(true)
                setMessage({ type: 'success', text: 'Preset Simulasi SKD lengkap berhasil dimuat.' })
              }}
              className="rounded-lg border border-[color:var(--hx-bfd3f1)] bg-[color:var(--hx-edf4ff)] px-3 py-2 text-xs font-bold text-brand-700 hover:bg-[color:var(--hx-e1edff)]"
            >
              Gunakan preset SKD lengkap
            </button>
            {editingId && <button type="button" onClick={reset} className="rounded-lg border border-[color:var(--hx-d9e5f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]">Modul baru</button>}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Judul modul<input value={draft.title} onChange={(event) => { const title = event.target.value; update((next) => { next.title = title; if (!slugEdited) next.slug = slugifyTryoutTitle(title) }) }} required className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" placeholder="Contoh: Tryout SKD CPNS Batch 1" /></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Link modul<input value={draft.slug} onChange={(event) => { setSlugEdited(true); update((next) => { next.slug = event.target.value.toLowerCase() }) }} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3 font-mono text-sm" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Dibuat otomatis dari judul dan harus unik.</span></label>
          <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Kategori tes<select value={draft.category} onChange={(event) => changeCategory(event.target.value as TryoutExamInput['category'])} required className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3"><option value="" disabled>Pilih kategori</option>{TRYOUT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">{draft.category === 'Persiapan CPNS' ? (skdPackageType === 'topic' ? 'Mode SKD CPNS per materi diterapkan (tanpa section, tanpa ambang lulus, 5 opsi).' : 'Format SKD CPNS (100 menit, tanpa section, ambang 65/80/166 & kumulatif 311, 5 opsi) otomatis diterapkan.') : 'Kategori utama mengelompokkan beberapa modul tryout.'}</span></label>
          {!isCpnsCategory && (
            <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Aturan penilaian<select value={draft.scoringConfig?.profile ?? 'standard'} onChange={(event) => changeScoringProfile(event.target.value as 'standard' | 'skd_cpns')} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3"><option value="standard">Standar (persen benar/total)</option><option value="skd_cpns">SKD CPNS (poin per subtes)</option></select><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">{isSkdProfile ? 'SKD CPNS menilai poin per materi (TWK/TIU/TKP).' : 'Nilai dihitung dari persentase jawaban benar atau bobot per soal.'}</span></label>
          )}
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Deskripsi<textarea value={draft.description} onChange={(event) => update((next) => { next.description = event.target.value })} required rows={3} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" />{draft.category === 'Persiapan CPNS' && <span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Terisi otomatis dengan deskripsi standar SKD CPNS (dapat diubah jika diperlukan).</span>}</label>
          <label className="sm:col-span-2 text-sm font-semibold text-[color:var(--hx-20375c)]">Petunjuk peserta<textarea value={draft.instructions} onChange={(event) => update((next) => { next.instructions = event.target.value })} required rows={3} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" />{draft.category === 'Persiapan CPNS' && <span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">{skdPackageType === 'topic' ? 'Terisi otomatis dengan petunjuk latihan SKD (dapat diubah jika diperlukan).' : 'Terisi otomatis dengan petunjuk pelaksanaan CAT SKD 100 menit (dapat diubah jika diperlukan).'}</span>}</label>
          <div className="sm:col-span-2 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f8fbff)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[color:var(--hx-20375c)]">Mode Tryout</p>
              {isSimulationScheduleLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
                  <Lock className="h-3 w-3" /> {editingRankedCount} peserta simulasi
                </span>
              )}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Pilih mode
                <select
                  value={draft.mode}
                  disabled={isSimulationScheduleLocked}
                  onChange={(event) => {
                    const mode = event.target.value as 'practice' | 'simulation'
                    if (mode === 'simulation' && isPracticeWithAttempts) return
                    update((next) => {
                      next.mode = mode
                      if (mode === 'practice') {
                        next.simulationOpensAt = null
                        next.simulationClosesAt = null
                      } else if (!next.simulationOpensAt || !next.simulationClosesAt) {
                        const opens = new Date(Date.now() + 60 * 60_000)
                        opens.setMinutes(0, 0, 0)
                        const closes = new Date(opens.getTime() + 2 * 60 * 60_000)
                        next.simulationOpensAt = opens.toISOString()
                        next.simulationClosesAt = closes.toISOString()
                      }
                    })
                  }}
                  className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 disabled:cursor-not-allowed disabled:bg-slate-100"
                >
                  <option value="practice">Latihan (kapan saja)</option>
                  <option value="simulation" disabled={isPracticeWithAttempts}>Simulasi (berjadwal, sekali, leaderboard)</option>
                </select>
                {isPracticeWithAttempts && (
                  <span className="mt-1.5 block text-[11px] font-medium text-amber-800">
                    Modul ini sudah pernah dikerjakan. Buat modul baru untuk simulasi.
                  </span>
                )}
              </label>
              <div className="rounded-xl border border-[color:var(--hx-dce8f7)] bg-white px-3.5 py-3 text-xs leading-5 text-[color:var(--hx-526987)]">
                {draft.mode === 'simulation'
                  ? 'Hanya 1 percobaan per pengguna selama periode dibuka. Pembahasan dan kunci jawaban ditahan sampai simulasi ditutup, lalu modul otomatis terbuka sebagai Latihan.'
                  : 'Pengguna dapat mengerjakan kapan saja sesuai batas percobaan dan langsung melihat pembahasan setelah selesai.'}
              </div>
            </div>
            {draft.mode === 'simulation' && (
              <div className="mt-3 space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-xs font-bold text-[color:var(--hx-526987)]">Waktu buka (WIB)
                    <input
                      type="datetime-local"
                      required
                      disabled={isSimulationScheduleLocked}
                      value={toWibDateTimeLocal(draft.simulationOpensAt)}
                      onChange={(event) => update((next) => { next.simulationOpensAt = fromWibDateTimeLocal(event.target.value) })}
                      className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
                    />
                    {draft.simulationOpensAt && (
                      <span className="mt-1 block font-normal text-[color:var(--hx-7184a1)]">{formatWibDateTime(draft.simulationOpensAt)}</span>
                    )}
                  </label>
                  <label className="text-xs font-bold text-[color:var(--hx-526987)]">Waktu tutup (WIB)
                    <input
                      type="datetime-local"
                      required
                      min={isSimulationScheduleLocked && editingExam?.simulationClosesAt ? toWibDateTimeLocal(editingExam.simulationClosesAt) : toWibDateTimeLocal(draft.simulationOpensAt) || undefined}
                      value={toWibDateTimeLocal(draft.simulationClosesAt)}
                      onChange={(event) => update((next) => { next.simulationClosesAt = fromWibDateTimeLocal(event.target.value) })}
                      className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm"
                    />
                    {draft.simulationClosesAt && (
                      <span className="mt-1 block font-normal text-[color:var(--hx-7184a1)]">{formatWibDateTime(draft.simulationClosesAt)}</span>
                    )}
                  </label>
                </div>
                {isSimulationScheduleLocked && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    Mode dan waktu buka simulasi dikunci karena sudah ada peserta. Waktu tutup hanya dapat diperpanjang.
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="sm:col-span-2 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f8fbff)] p-4">
            <p className="text-sm font-extrabold text-[color:var(--hx-20375c)]">Akses dan harga modul</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Tipe akses
                <select value={draft.accessType} onChange={(event) => changeAccessType(event.target.value as TryoutExamInput['accessType'])} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3">
                  {TRYOUT_ACCESS_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">{TRYOUT_ACCESS_TYPES.find((item) => item.value === draft.accessType)?.description}</span>
              </label>
              <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Harga normal (Kredit)
                <input type="number" min={draft.accessType === 'free' ? 0 : 1} max={100} value={draft.creditPrice} disabled={draft.accessType === 'free'} onChange={(event) => update((next) => { next.creditPrice = Number(event.target.value) })} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 disabled:bg-slate-100" />
                <span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Admin dapat menentukan harga 1–100 Kredit per modul berbayar.</span>
              </label>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm font-bold text-[color:var(--hx-20375c)]">
              <input type="checkbox" checked={draft.discountCreditPrice !== null} disabled={draft.accessType === 'free'} onChange={(event) => togglePromotion(event.target.checked)} />
              Aktifkan harga promo berjadwal
            </label>
            {draft.discountCreditPrice !== null && (
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <label className="text-xs font-bold text-[color:var(--hx-526987)]">Harga promo
                  <input type="number" min={0} max={Math.max(0, draft.creditPrice - 1)} value={draft.discountCreditPrice} onChange={(event) => update((next) => { next.discountCreditPrice = Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm" />
                </label>
                <label className="text-xs font-bold text-[color:var(--hx-526987)]">Mulai promo
                  <input type="datetime-local" value={toDateTimeLocal(draft.discountStartsAt)} onChange={(event) => update((next) => { next.discountStartsAt = fromDateTimeLocal(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm" />
                </label>
                <label className="text-xs font-bold text-[color:var(--hx-526987)]">Berakhir promo
                  <input type="datetime-local" value={toDateTimeLocal(draft.discountEndsAt)} onChange={(event) => update((next) => { next.discountEndsAt = fromDateTimeLocal(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm" />
                </label>
              </div>
            )}
          </div>
          {!(isCpnsCategory || isSkdProfile) && (
            <div className="rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f8fbff)] px-3.5 py-3 text-sm text-[color:var(--hx-20375c)]">
              <span className="font-semibold">Total durasi pengerjaan</span>
              <p className="mt-1 font-extrabold text-[color:var(--hx-1764ee)]">{totalSectionDuration} menit</p>
              {!sectionless && <span className="text-[11px] text-[color:var(--hx-7184a1)]">Jeda tambahan: {totalBreakDuration} menit</span>}
            </div>
          )}
          <div className={`grid min-w-0 gap-3 ${(isCpnsCategory || isSkdProfile) ? 'sm:col-span-2' : ''}`}>
            {(isCpnsCategory || isSkdProfile) ? (
              <div className="space-y-4 rounded-2xl border border-line bg-brand-50/40 p-4 text-heading">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-brand-700">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-extrabold uppercase tracking-wider">Paket &amp; Aturan SKD CPNS</span>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                    {skdPackageType === 'full' ? 'Simulasi Lengkap' : 'Latihan per Materi'}
                  </span>
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold text-heading">Jenis paket</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => changeSkdPackageType('full')}
                      aria-pressed={skdPackageType === 'full'}
                      className={`rounded-xl border px-3.5 py-3 text-left transition ${
                        skdPackageType === 'full'
                          ? 'border-brand-500 bg-white ring-2 ring-brand-500/20'
                          : 'border-line bg-white/70 hover:bg-white'
                      }`}
                    >
                      <span className="block text-sm font-bold text-heading">Simulasi lengkap</span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        Tepat TWK 30 · TIU 35 · TKP 45 (110 soal), 100 menit, ambang 65/80/166 (kumulatif 311).
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => changeSkdPackageType('topic')}
                      aria-pressed={skdPackageType === 'topic'}
                      className={`rounded-xl border px-3.5 py-3 text-left transition ${
                        skdPackageType === 'topic'
                          ? 'border-brand-500 bg-white ring-2 ring-brand-500/20'
                          : 'border-line bg-white/70 hover:bg-white'
                      }`}
                    >
                      <span className="block text-sm font-bold text-heading">Latihan per materi</span>
                      <span className="mt-1 block text-xs leading-5 text-muted">
                        Pilih materi TWK/TIU/TKP, minimal 5 soal per materi, durasi fleksibel, tanpa ambang lulus.
                      </span>
                    </button>
                  </div>
                </div>

                {skdPackageType === 'full' ? (
                  <div className="space-y-3 border-t border-line pt-3">
                    <p className="text-xs font-semibold leading-relaxed text-heading">
                      Format resmi SKD CPNS: 110 soal (TWK 30 · TIU 35 · TKP 45), 100 menit, ambang 65/80/166 (kumulatif 311), jawaban benar 5 poin (salah/kosong 0), TKP 1–5 poin. Aturan ini diatur sistem dan tidak dapat diubah.
                    </p>
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="rounded-xl border border-line bg-white p-2.5">
                        <span className="block font-bold text-heading">TWK</span>
                        <span className="text-xs font-extrabold text-brand-700">Min. 65 poin</span>
                        <span className="mt-0.5 block text-[10px] text-muted">30 soal · Maks. 150 · +5/benar</span>
                      </div>
                      <div className="rounded-xl border border-line bg-white p-2.5">
                        <span className="block font-bold text-heading">TIU</span>
                        <span className="text-xs font-extrabold text-brand-700">Min. 80 poin</span>
                        <span className="mt-0.5 block text-[10px] text-muted">35 soal · Maks. 175 · +5/benar</span>
                      </div>
                      <div className="rounded-xl border border-line bg-white p-2.5">
                        <span className="block font-bold text-heading">TKP</span>
                        <span className="text-xs font-extrabold text-brand-700">Min. 166 poin</span>
                        <span className="mt-0.5 block text-[10px] text-muted">45 soal · Maks. 225 · Bobot 1–5</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[11px] text-muted">
                      <span>Durasi: <strong className="text-heading">100 Menit (Tanpa Section)</strong></span>
                      <span>Total Soal Resmi: <strong className="text-heading">110 Butir</strong></span>
                      <span>Ambang Kumulatif: <strong className="text-heading">≥ 311 / 550 Poin</strong></span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 border-t border-line pt-3">
                    <div>
                      <p className="mb-2 text-xs font-bold text-heading">Materi yang diujikan</p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {SKD_TOPIC_ORDER.map((slug) => {
                          const checked = skdSelectedTopics.includes(slug)
                          return (
                            <label
                              key={slug}
                              className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-xs transition ${
                                checked
                                  ? 'border-brand-500 bg-white'
                                  : 'border-line bg-white/60 hover:bg-white'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(event) => toggleSkdTopic(slug, event.target.checked)}
                                className="mt-0.5"
                              />
                              <span>
                                <strong className="block font-extrabold text-heading">{slug.toUpperCase()}</strong>
                                <span className="text-[11px] text-muted">{SKD_TOPIC_LABELS[slug]}</span>
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                      <label className="text-xs font-bold text-heading">
                        Durasi pengerjaan (menit)
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={draft.durationMinutes}
                          onChange={(event) => {
                            const raw = Number(event.target.value)
                            setSkdDurationManuallyEdited(true)
                            update((next) => {
                              next.durationMinutes = raw
                              if (next.content[0]) next.content[0].durationMinutes = raw
                            })
                          }}
                          className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-semibold text-heading"
                        />
                      </label>
                      <p className="text-[11px] leading-5 text-muted">
                        Default: 1 menit per soal, dibulatkan ({getDefaultTopicDurationMinutes(questionCount)} menit untuk {questionCount} soal). Penilaian TWK/TIU +5 poin per benar dan TKP 1–5 poin, tanpa ambang lulus.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Nilai lulus
                <input type="number" min={0} max={100} value={draft.passingScore} onChange={(event) => update((next) => { next.passingScore = Number(event.target.value) })} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-3.5 py-3" />
              </label>
            )}
            <div className="rounded-xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f8fbff)] p-3.5">
              <label className="flex items-center gap-2 text-sm font-semibold text-[color:var(--hx-20375c)]">
                <input type="checkbox" checked={draft.attemptLimit === null} onChange={(event) => update((next) => { next.attemptLimit = event.target.checked ? null : 3 })} />
                Percobaan tidak terbatas
              </label>
              {draft.attemptLimit !== null && (
                <label className="mt-3 block text-xs font-bold text-[color:var(--hx-526987)]">Maksimal percobaan
                  <input type="number" min={1} max={20} value={draft.attemptLimit} onChange={(event) => update((next) => { next.attemptLimit = Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm" />
                </label>
              )}
              <span className="mt-2 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">
                {draft.mode === 'simulation'
                  ? 'Berlaku setelah periode simulasi ditutup (mode Latihan). Selama periode simulasi dibuka, setiap pengguna hanya mendapat 1 kesempatan.'
                  : 'Pengaturan berlaku saat pengguna membuka modul. Sesi yang terputus tetap dapat dilanjutkan.'}
              </span>
            </div>
          </div>
        </div>

        {!(isCpnsCategory || isSkdProfile) && (
          <fieldset className="mt-7 min-w-0 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f8fbff)] p-4">
            <legend className="px-2 text-sm font-bold text-[color:var(--hx-20375c)]">Susunan soal</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => changeSectionMode(false)} className={`rounded-xl border px-4 py-3 text-left text-sm ${!sectionless ? 'border-brand-500 bg-[color:var(--hx-eaf3ff)] font-bold text-brand-700' : 'border-[color:var(--hx-d5e2f3)] bg-white text-[color:var(--hx-526987)]'}`}>Dengan section<span className="mt-1 block text-xs font-normal">Tiap section punya materi, timer, dan jeda sendiri.</span></button>
              <button type="button" onClick={() => changeSectionMode(true)} className={`rounded-xl border px-4 py-3 text-left text-sm ${sectionless ? 'border-brand-500 bg-[color:var(--hx-eaf3ff)] font-bold text-brand-700' : 'border-[color:var(--hx-d5e2f3)] bg-white text-[color:var(--hx-526987)]'}`}>Tanpa section<span className="mt-1 block text-xs font-normal">Satu daftar soal dengan satu timer untuk seluruh tryout.</span></button>
            </div>
          </fieldset>
        )}

        {/* Panel Kesiapan Publikasi SKD CPNS */}
        {isSkdProfile && skdReadiness && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex items-center gap-2.5">
                {skdReadiness.ready ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                )}
                <h3 className="text-base font-extrabold text-heading">Kesiapan publikasi</h3>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                skdReadiness.ready
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}>
                {skdReadiness.ready
                  ? 'Siap dipublikasikan'
                  : `Belum siap · ${skdReadiness.required.length} hal wajib`}
              </span>
            </div>

            {(!skdReadiness.ready || skdReadiness.suggestions.length > 0) && (
              <div className="space-y-5 border-t border-line p-5">
                {!skdReadiness.ready && skdReadiness.topics.length > 0 && (
                  <div className="space-y-3">
                    {skdReadiness.topics.map((topic) => {
                      const pct = topic.target !== null
                        ? Math.min(100, Math.round((topic.count / topic.target) * 100))
                        : Math.min(100, Math.round((topic.count / 5) * 100))
                      const isMet = topic.target !== null ? topic.count === topic.target : topic.count >= 5
                      const isExcess = topic.target !== null && topic.count > topic.target

                      return (
                        <div key={topic.slug} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-heading">
                              <span className="mr-1.5 inline-block rounded bg-brand-50 px-1.5 py-0.5 font-extrabold text-brand-700">
                                {topic.slug.toUpperCase()}
                              </span>
                              {topic.label}
                            </span>
                            <span className={`font-bold ${
                              isExcess
                                ? 'text-red-700'
                                : isMet
                                  ? 'text-emerald-700'
                                  : 'text-muted'
                            }`}>
                              {topic.target !== null ? `${topic.count} / ${topic.target} soal` : `${topic.count} soal`}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-brand-50">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isExcess
                                  ? 'bg-red-500'
                                  : isMet
                                    ? 'bg-emerald-500'
                                    : 'bg-brand-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {skdReadiness.required.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/50 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-red-800">
                      Wajib sebelum publikasi
                    </p>
                    <ul className="space-y-2 text-xs text-red-900">
                      {skdReadiness.required.map((issue, idx) => (
                        <li key={`${issue.code}-${idx}`} className="flex items-center justify-between gap-3 rounded-lg border border-red-200/70 bg-white px-3 py-2">
                          <span className="flex items-start gap-2 leading-5">
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                            <span>{issue.message}</span>
                          </span>
                          {issue.questionIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => jumpToQuestion(issue.questionIds[0]!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-100"
                            >
                              Lihat soal
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {skdReadiness.suggestions.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      Saran
                    </p>
                    <ul className="space-y-2 text-xs text-amber-900">
                      {skdReadiness.suggestions.map((issue, idx) => (
                        <li key={`${issue.code}-${idx}`} className="flex items-center justify-between gap-3 rounded-lg border border-amber-200/70 bg-white px-3 py-2">
                          <span className="flex items-start gap-2 leading-5">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                            <span>{issue.message}</span>
                          </span>
                          {issue.questionIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => jumpToQuestion(issue.questionIds[0]!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                            >
                              Lihat soal
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <p className="mt-4 text-xs text-[color:var(--hx-607ca7)]">Seret pegangan soal untuk mengubah urutan, atau gunakan tombol naik dan turun. Simpan soal langsung menyimpan soal ke modul. Gunakan Simpan Modul untuk pengaturan paket, urutan, dan penghapusan. Jika opsi acak aktif, peserta akan melihat urutan soal yang diacak.</p>
        <div className="mt-7 space-y-5">
          {draft.content.map((section, sectionIndex) => {
            const displayedQuestions = section.questions
              .map((q, idx) => ({ q, originalIndex: idx }))
              .filter(({ q }) => {
                if (isSkdProfile && skdTopicFilter !== 'all' && q.topicSlug !== skdTopicFilter) return false
                if (isSkdProfile && skdSubtopicFilter !== 'all') {
                  if (skdSubtopicFilter === '__unlabeled__') return !q.subtopicSlug
                  return q.subtopicSlug === skdSubtopicFilter
                }
                return true
              })

            const selectedQuestions = section.questions.filter((q) => selectedQuestionIds.has(q.id))
            const selectedTopic = selectedQuestions.length > 0 && selectedQuestions.every((q) => q.topicSlug === selectedQuestions[0]!.topicSlug)
              ? selectedQuestions[0]!.topicSlug
              : null

            return (
              <section key={section.id} className="min-w-0 rounded-2xl border border-[color:var(--hx-cfdef2)] bg-[color:var(--hx-f8fbff)] p-3 sm:p-5">
                <div className="flex flex-wrap gap-3">
                  <div className="min-w-0 flex-1">
                    {!sectionless && (
                      <label className="text-xs font-bold text-[color:var(--hx-526987)]">Section<select value={section.topicSlug} onChange={(event) => changeSectionTopic(sectionIndex, event.target.value)} className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 font-bold">
                        {availableTopics.map((topic) => <option key={topic.slug} value={topic.slug}>{topic.name}</option>)}
                      </select>
                      <span className="mt-1 block font-normal text-[color:var(--hx-7184a1)]">Semua soal di bagian ini otomatis mengikuti section yang dipilih.</span>
                    </label>
                  )}
                    {sectionless && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[color:var(--hx-20375c)]">{isSkdProfile ? 'Daftar Soal SKD' : 'Daftar soal'}</p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCollapsedQuestionIds(new Set(section.questions.map((q) => q.id)))}
                            className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs font-semibold text-[color:var(--hx-526987)] hover:bg-slate-50"
                          >
                            Ciutkan semua
                          </button>
                          <button
                            type="button"
                            onClick={() => setCollapsedQuestionIds(new Set())}
                            className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs font-semibold text-[color:var(--hx-526987)] hover:bg-slate-50"
                          >
                            Buka semua
                          </button>
                          {isSkdProfile && (
                            <button
                              type="button"
                              onClick={() => {
                                setImportModalOpen(true)
                                setImportParsed(null)
                                setImportText('')
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-100"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5" />
                              Impor soal (Excel/CSV)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {!sectionless && <textarea value={section.description} onChange={(event) => update((next) => { next.content[sectionIndex]!.description = event.target.value })} rows={2} className="mt-2 w-full rounded-xl border border-[color:var(--hx-dbe6f5)] bg-white px-3.5 py-2.5 text-sm" placeholder="Deskripsi section" />}
                  </div>
                  {!sectionless && !(isCpnsCategory || isSkdProfile) && (
                    <div className="flex items-start gap-1">
                      <button type="button" onClick={() => moveSection(sectionIndex, -1)} disabled={sectionIndex === 0} className="rounded-lg p-2 text-[color:var(--hx-607ca7)] disabled:opacity-30" aria-label="Naikkan section"><ChevronUp className="h-4 w-4" /></button>
                      <button type="button" onClick={() => moveSection(sectionIndex, 1)} disabled={sectionIndex === draft.content.length - 1} className="rounded-lg p-2 text-[color:var(--hx-607ca7)] disabled:opacity-30" aria-label="Turunkan section"><ChevronDown className="h-4 w-4" /></button>
                      <button type="button" onClick={() => { if (draft.content.length > 1) update((next) => { next.content.splice(sectionIndex, 1) }) }} disabled={draft.content.length === 1} className="rounded-lg p-2 text-red-600 disabled:opacity-30" aria-label="Hapus section"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>

                {!(isCpnsCategory || isSkdProfile) && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-bold text-[color:var(--hx-526987)]">{sectionless ? 'Durasi tryout (menit)' : 'Durasi section (menit)'}
                      <input type="number" min={1} max={300} value={section.durationMinutes} onChange={(event) => update((next) => { next.content[sectionIndex]!.durationMinutes = Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm" />
                    </label>
                    {!sectionless && (
                      <label className="text-xs font-bold text-[color:var(--hx-526987)]">Jeda setelah section (menit)
                        <input type="number" min={0} max={30} value={sectionIndex === draft.content.length - 1 ? 0 : section.breakDurationMinutes} disabled={sectionIndex === draft.content.length - 1} onChange={(event) => update((next) => { next.content[sectionIndex]!.breakDurationMinutes = Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-sm disabled:bg-slate-100" />
                        <span className="mt-1 block font-normal text-[color:var(--hx-7184a1)]">{sectionIndex === draft.content.length - 1 ? 'Tidak berlaku pada section terakhir.' : 'Peserta dapat melewati jeda setelah konfirmasi.'}</span>
                      </label>
                    )}
                  </div>
                )}

                {/* Filter tab bar per topik untuk SKD */}
                {isSkdProfile && (() => {
                  const filterTopics: Array<'all' | SkdTopicSlug> = skdPackageType === 'full'
                    ? ['all', 'twk', 'tiu', 'tkp']
                    : ['all', ...SKD_TOPIC_ORDER.filter((slug) => skdSelectedTopics.includes(slug) || skdTopicCounts[slug] > 0)]
                  return (
                    <div className="mt-4 border-t border-[color:var(--hx-dce8f7)] pt-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[color:var(--hx-526987)] mr-1">Filter materi:</span>
                        {filterTopics.map((filterKey) => {
                          const isActive = skdTopicFilter === filterKey
                          let label = `Semua (${section.questions.length})`
                          if (filterKey !== 'all') {
                            label = skdPackageType === 'full'
                              ? `${filterKey.toUpperCase()} (${skdTopicCounts[filterKey]}/${filterKey === 'twk' ? 30 : filterKey === 'tiu' ? 35 : 45})`
                              : `${filterKey.toUpperCase()} (${skdTopicCounts[filterKey]} soal)`
                          }

                          return (
                            <button
                              key={filterKey}
                              type="button"
                              onClick={() => handleTopicFilterChange(filterKey)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                                isActive
                                  ? 'bg-brand-600 text-white shadow-sm'
                                  : 'bg-white border border-[color:var(--hx-cddbf0)] text-[color:var(--hx-526987)] hover:bg-slate-50'
                              }`}
                            >
                              {label}
                            </button>
                          )
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <span className="font-bold text-[color:var(--hx-526987)]">Filter sub-materi:</span>
                        <select
                          value={skdSubtopicFilter}
                          onChange={(e) => setSkdSubtopicFilter(e.target.value)}
                          className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs text-[color:var(--hx-20375c)]"
                        >
                          <option value="all">Semua Sub-materi</option>
                          <option value="__unlabeled__">Tanpa Sub-materi ({subtopicCountsInDraft.__unlabeled__ || 0})</option>
                          {(skdTopicFilter === 'all' ? SKD_SUBTOPICS : getSubtopicsByTopic(skdTopicFilter)).map((sub) => {
                            const count = subtopicCountsInDraft[sub.slug] || 0
                            return (
                              <option key={sub.slug} value={sub.slug}>
                                {sub.groupName ? `${sub.groupName} – ${sub.name}` : sub.name} ({count})
                              </option>
                            )
                          })}
                        </select>
                      </div>
                    </div>
                  )
                })()}

                {/* Bar Pelabelan Massal SKD */}
                {isSkdProfile && selectedQuestionIds.size > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/80 p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-brand-900">
                        {selectedQuestionIds.size} soal dipilih
                      </span>
                      {selectedTopic ? (
                        <span className="rounded bg-brand-100 px-2 py-0.5 text-[11px] font-extrabold text-brand-800 uppercase">
                          Topik: {selectedTopic}
                        </span>
                      ) : (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Topik berbeda (Pelabelan massal hanya untuk topik yang sama)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedTopic && (
                        <>
                          <select
                            value={bulkSubtopicSelection}
                            onChange={(e) => setBulkSubtopicSelection(e.target.value)}
                            className="rounded-lg border border-brand-300 bg-white px-2.5 py-1 text-xs text-[color:var(--hx-20375c)]"
                          >
                            <option value="">-- Pilih Sub-materi --</option>
                            {selectedTopic === 'tiu' ? (
                              <>
                                <optgroup label="Kemampuan Verbal">
                                  {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'verbal').map((s) => (
                                    <option key={s.slug} value={s.slug}>{s.name}</option>
                                  ))}
                                </optgroup>
                                <optgroup label="Kemampuan Numerik">
                                  {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'numerik').map((s) => (
                                    <option key={s.slug} value={s.slug}>{s.name}</option>
                                  ))}
                                </optgroup>
                                <optgroup label="Kemampuan Figural">
                                  {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'figural').map((s) => (
                                    <option key={s.slug} value={s.slug}>{s.name}</option>
                                  ))}
                                </optgroup>
                              </>
                            ) : (
                              getSubtopicsByTopic(selectedTopic).map((s) => (
                                <option key={s.slug} value={s.slug}>{s.name}</option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={!bulkSubtopicSelection}
                            onClick={() => {
                              update((next) => {
                                const res = applyBulkSubtopic(next.content[sectionIndex]!.questions, selectedQuestionIds, bulkSubtopicSelection)
                                if (res.success) {
                                  setMessage({ type: 'success', text: `Berhasil menetapkan sub-materi ke ${res.updatedCount} soal.` })
                                  setSelectedQuestionIds(new Set())
                                  setBulkSubtopicSelection('')
                                } else {
                                  setMessage({ type: 'error', text: res.error || 'Gagal menetapkan sub-materi massal.' })
                                }
                              })
                            }}
                            className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-40"
                          >
                            Terapkan
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedQuestionIds(new Set())
                          setBulkSubtopicSelection('')
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-4 space-y-4">
                  {displayedQuestions.map(({ q: question, originalIndex: questionIndex }) => (
                    <article
                      key={question.id}
                      ref={(node) => { questionRefs.current[question.id] = node }}
                      id={`tryout-question-${question.id}`}
                      onDragOver={(event) => {
                        if (draggingQuestion.current?.sectionId === section.id) {
                          event.preventDefault()
                          event.dataTransfer.dropEffect = 'move'
                          setDragOverQuestionId(question.id)
                        }
                      }}
                      onDrop={(event) => {
                        if (draggingQuestion.current?.sectionId === section.id) {
                          event.preventDefault()
                          dropQuestion(sectionIndex, question.id)
                        }
                      }}
                      className={'min-w-0 scroll-mt-24 rounded-xl border bg-white p-3 transition-shadow sm:p-4 ' + (
                        dragOverQuestionId === question.id
                          ? 'border-brand-500 ring-2 ring-brand-100'
                          : highlightedQuestionId === question.id
                            ? 'border-brand-500 ring-2 ring-brand-500/30'
                            : 'border-[color:var(--hx-dbe6f5)]'
                      )}
                    >
                      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          {isSkdProfile && (
                            <input
                              type="checkbox"
                              checked={selectedQuestionIds.has(question.id)}
                              onChange={(e) => {
                                setSelectedQuestionIds((prev) => {
                                  const next = new Set(prev)
                                  if (e.target.checked) next.add(question.id)
                                  else next.delete(question.id)
                                  return next
                                })
                              }}
                              className="h-4 w-4 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                              title="Pilih untuk pelabelan massal"
                              aria-label={`Pilih soal ${questionIndex + 1}`}
                            />
                          )}
                          <button
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              draggingQuestion.current = { sectionId: section.id, questionId: question.id }
                              event.dataTransfer.effectAllowed = 'move'
                              event.dataTransfer.setData('text/plain', question.id)
                            }}
                            onDragEnd={() => {
                              draggingQuestion.current = null
                              setDragOverQuestionId(null)
                            }}
                            className="shrink-0 cursor-grab rounded-lg p-1.5 text-[color:var(--hx-7184a1)] hover:bg-[color:var(--hx-edf4ff)] active:cursor-grabbing"
                            aria-label={`Seret soal ${questionIndex + 1}`}
                            title="Seret untuk mengubah urutan"
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                          <span className="shrink-0 text-sm font-bold text-[color:var(--hx-20375c)]">Soal {questionIndex + 1}</span>
                          {isSkdProfile && (
                            <div className="flex items-center gap-0.5 rounded-lg border border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-edf4ff)] p-0.5">
                              {(['twk', 'tiu', 'tkp'] as const).map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => handleSkdTopicChange(sectionIndex, questionIndex, t)}
                                  className={`px-2 py-0.5 text-[11px] font-extrabold rounded transition-all ${
                                    question.topicSlug === t
                                      ? 'bg-brand-600 text-white shadow-sm'
                                      : 'text-[color:var(--hx-506c92)] hover:text-[color:var(--hx-173052)]'
                                  }`}
                                >
                                  {t.toUpperCase()}
                                </button>
                              ))}
                            </div>
                          )}
                          {collapsedQuestionIds.has(question.id) && (
                            <span className="min-w-0 truncate text-sm text-[color:var(--hx-405778)]" title={question.prompt}>
                              — {question.prompt.trim() || 'Pertanyaan belum diisi'}
                            </span>
                          )}
                          {collapsedQuestionIds.has(question.id) && question.subtopicSlug && (
                            <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold text-sky-700">
                              {findSubtopic(question.subtopicSlug)?.name || question.subtopicSlug}
                            </span>
                          )}
                          {collapsedQuestionIds.has(question.id) && isSkdProfile && !question.subtopicSlug && (
                            <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                              Tanpa sub-materi
                            </span>
                          )}
                          {collapsedQuestionIds.has(question.id) && getQuestionBadge(question)}
                          {collapsedQuestionIds.has(question.id) && savedQuestionIds.has(question.id) && (
                            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">Tersimpan</span>
                          )}
                        </div>
                        <div className="flex w-full flex-wrap items-center justify-end gap-1 md:w-auto md:shrink-0">
                          <button type="button" onClick={() => moveQuestion(sectionIndex, questionIndex, questionIndex - 1)} disabled={questionIndex === 0} className="rounded-lg p-1.5 text-[color:var(--hx-607ca7)] hover:bg-[color:var(--hx-edf4ff)] disabled:opacity-30" aria-label={`Naikkan soal ${questionIndex + 1}`}><ChevronUp className="h-4 w-4" /></button>
                          <button type="button" onClick={() => moveQuestion(sectionIndex, questionIndex, questionIndex + 1)} disabled={questionIndex === section.questions.length - 1} className="rounded-lg p-1.5 text-[color:var(--hx-607ca7)] hover:bg-[color:var(--hx-edf4ff)] disabled:opacity-30" aria-label={`Turunkan soal ${questionIndex + 1}`}><ChevronDown className="h-4 w-4" /></button>
                          <button type="button" onClick={() => setPreviewQuestionId((current) => current === question.id ? null : question.id)} aria-expanded={previewQuestionId === question.id} aria-controls={`preview-${question.id}`} className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--hx-cddbf0)] px-3 py-2 text-xs font-bold text-brand-700"><Eye className="h-3.5 w-3.5" />{previewQuestionId === question.id ? 'Tutup pratinjau' : 'Pratinjau'}</button>
                          {collapsedQuestionIds.has(question.id) ? (
                            <button type="button" onClick={() => setCollapsedQuestionIds((current) => { const next = new Set(current); next.delete(question.id); return next })} className="rounded-lg border border-[color:var(--hx-cddbf0)] px-3 py-2 text-xs font-bold text-brand-700" aria-label={`Edit soal ${questionIndex + 1}`}>Edit</button>
                          ) : (
                            <button type="button" onClick={() => setCollapsedQuestionIds((current) => new Set(current).add(question.id))} className="rounded-lg border border-[color:var(--hx-cddbf0)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]" aria-label={`Ciutkan soal ${questionIndex + 1}`}>Ciutkan</button>
                          )}
                        </div>
                      </div>
                      {previewQuestionId === question.id && <div id={`preview-${question.id}`}><TryoutQuestionPreview question={question} /></div>}
                      {!collapsedQuestionIds.has(question.id) && <>
                        <p className="mb-2 text-xs text-[color:var(--hx-7184a1)]">Rumus bisa dipakai di pertanyaan, pilihan jawaban, dan pembahasan. Dalam kalimat: <code>{String.raw`\(...\)`}</code>. Terpisah: <code>{String.raw`\[...\]`}</code>. Lihat hasilnya lewat Pratinjau.</p>
                        <div className="flex gap-3">
                          <AutoResizeTextarea value={question.prompt} onValueChange={(value) => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.prompt = value })} onChange={(event) => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.prompt = event.target.value })} rows={4} required className="min-w-0 flex-1 rounded-xl border border-[color:var(--hx-cddbf0)] px-3 py-2.5 text-sm" placeholder="Tulis pertanyaan" />
                          <button type="button" onClick={() => { if (section.questions.length > 1) update((next) => { next.content[sectionIndex]!.questions.splice(questionIndex, 1); syncTopicDurationIfAuto(next) }) }} disabled={section.questions.length === 1} className="self-start rounded-lg p-2 text-red-600 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
                        </div>
                        {sectionless && <label className={`mt-3 ${isSkdProfile ? 'hidden' : 'block'} text-xs font-bold text-[color:var(--hx-526987)]`}>Materi soal<select value={question.topicSlug} onChange={(event) => changeQuestionTopic(sectionIndex, questionIndex, event.target.value)} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-d7e2f1)] bg-white px-3 py-2.5 text-sm font-normal">
                            {availableTopics.map((topic) => <option key={topic.slug} value={topic.slug}>{topic.name}</option>)}
                          </select></label>}
                        {isSkdProfile && (
                          <label className="mt-3 block text-xs font-bold text-[color:var(--hx-526987)]">
                            Sub-materi
                            <select
                              value={question.subtopicSlug || ''}
                              onChange={(event) => {
                                const val = event.target.value || undefined
                                update((next) => {
                                  next.content[sectionIndex]!.questions[questionIndex]!.subtopicSlug = val
                                })
                              }}
                              className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-d7e2f1)] bg-white px-3 py-2.5 text-sm font-normal"
                            >
                              <option value="">-- Tanpa sub-materi (opsional) --</option>
                              {question.topicSlug === 'tiu' ? (
                                <>
                                  <optgroup label="Kemampuan Verbal">
                                    {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'verbal').map((sub) => (
                                      <option key={sub.slug} value={sub.slug}>{sub.name}</option>
                                    ))}
                                  </optgroup>
                                  <optgroup label="Kemampuan Numerik">
                                    {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'numerik').map((sub) => (
                                      <option key={sub.slug} value={sub.slug}>{sub.name}</option>
                                    ))}
                                  </optgroup>
                                  <optgroup label="Kemampuan Figural">
                                    {getSubtopicsByTopic('tiu').filter((s) => s.groupSlug === 'figural').map((sub) => (
                                      <option key={sub.slug} value={sub.slug}>{sub.name}</option>
                                    ))}
                                  </optgroup>
                                </>
                              ) : (
                                getSubtopicsByTopic(question.topicSlug || 'twk').map((sub) => (
                                  <option key={sub.slug} value={sub.slug}>{sub.name}</option>
                                ))
                              )}
                            </select>
                          </label>
                        )}
                        {initialQuestionBank.find((item) => item.id === question.id)?.linkedExamIds.some((examId) => examId !== editingId) && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                            <span>Soal bank digunakan paket lain. Isinya dijaga tetap sama.</span>
                            <button type="button" onClick={() => copySharedQuestion(sectionIndex, questionIndex)} className="font-extrabold text-blue-700 underline">Jadikan salinan untuk diedit</button>
                          </div>
                        )}
                        {!isSkdProfile && (
                          <label className="mt-3 block text-xs font-bold text-[color:var(--hx-526987)]">Metode penilaian
                            <select value={question.questionType} onChange={(event) => update((next) => { const target = next.content[sectionIndex]!.questions[questionIndex]!; target.questionType = event.target.value as typeof target.questionType; target.options.forEach((option, index) => { option.isCorrect = target.questionType === 'single_correct' && index === 0; option.scoreValue = target.questionType === 'single_correct' ? null : (option.scoreValue ?? Math.max(1, target.options.length - index)) }) })} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-d7e2f1)] bg-white px-3 py-2.5 text-sm font-normal">
                              <option value="single_correct">Pilihan ganda (Benar / salah)</option>
                              <option value="weighted_choice">Pilihan berbobot</option>
                            </select>
                          </label>
                        )}
                        <div className="mt-3">
                          <TryoutImageEditor imageId={question.questionImageId} label="Gambar soal (opsional)" busy={uploadingImage === `${sectionIndex}-${questionIndex}-questionImageId`} onUpload={(file) => void uploadImage(file, sectionIndex, questionIndex, 'questionImageId')} onRemove={() => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.questionImageId = null })} />
                        </div>
                        <div className="mt-3 space-y-2">
                          {isSkdProfile && question.questionType === 'weighted_choice' && (
                            <div className="flex items-center justify-between py-1">
                              <span className="text-xs font-bold text-[color:var(--hx-526987)]">Poin pilihan (1–5 tanpa duplikat):</span>
                              <button
                                type="button"
                                onClick={() => autoFillTkpPoints(sectionIndex, questionIndex)}
                                className="text-xs font-bold text-brand-600 hover:underline"
                              >
                                Isi otomatis 5-4-3-2-1 sesuai urutan
                              </button>
                            </div>
                          )}
                          {question.options.map((option, optionIndex) => {
                            const optionLetter = String.fromCharCode(65 + optionIndex)
                            return (
                              <div key={option.id} className="flex items-center gap-2">
                                {isSkdProfile ? (
                                  question.questionType === 'single_correct' ? (
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={`correct-${question.id}`}
                                        checked={option.isCorrect}
                                        onChange={() => update((next) => {
                                          next.content[sectionIndex]!.questions[questionIndex]!.options.forEach((item, index) => {
                                            item.isCorrect = index === optionIndex
                                          })
                                        })}
                                        aria-label={`Jadikan pilihan ${optionLetter} jawaban benar`}
                                      />
                                      <span className="w-5 text-center text-xs font-extrabold text-brand-700">{optionLetter}</span>
                                    </label>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-5 text-center text-xs font-extrabold text-brand-700">{optionLetter}</span>
                                      <select
                                        value={option.scoreValue ?? 1}
                                        onChange={(event) => update((next) => {
                                          next.content[sectionIndex]!.questions[questionIndex]!.options[optionIndex]!.scoreValue = Number(event.target.value)
                                        })}
                                        className="w-28 rounded-lg border border-[color:var(--hx-d7e2f1)] bg-white px-2 py-2 text-xs font-bold text-[color:var(--hx-20375c)]"
                                        aria-label={`Poin pilihan ${optionLetter}`}
                                      >
                                        <option value={5}>5 (Terbaik)</option>
                                        <option value={4}>4</option>
                                        <option value={3}>3</option>
                                        <option value={2}>2</option>
                                        <option value={1}>1</option>
                                      </select>
                                    </div>
                                  )
                                ) : (
                                  question.questionType === 'single_correct' ? (
                                    <input
                                      type="radio"
                                      name={`correct-${question.id}`}
                                      checked={option.isCorrect}
                                      onChange={() => update((next) => {
                                        next.content[sectionIndex]!.questions[questionIndex]!.options.forEach((item, index) => {
                                          item.isCorrect = index === optionIndex
                                        })
                                      })}
                                      aria-label={`Jadikan pilihan ${optionIndex + 1} jawaban benar`}
                                    />
                                  ) : (
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={option.scoreValue ?? 0}
                                      onChange={(event) => update((next) => {
                                        next.content[sectionIndex]!.questions[questionIndex]!.options[optionIndex]!.scoreValue = Number(event.target.value)
                                      })}
                                      className="w-16 rounded-lg border border-[color:var(--hx-d7e2f1)] px-2 py-2 text-sm"
                                      aria-label={`Nilai pilihan ${optionIndex + 1}`}
                                    />
                                  )
                                )}
                                <input
                                  value={option.label}
                                  onChange={(event) => update((next) => {
                                    next.content[sectionIndex]!.questions[questionIndex]!.options[optionIndex]!.label = event.target.value
                                  })}
                                  required
                                  className="min-w-0 flex-1 rounded-lg border border-[color:var(--hx-d7e2f1)] px-3 py-2 text-sm"
                                  placeholder={`Pilihan ${optionLetter}`}
                                />
                                {!isSkdProfile && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (question.options.length > 2) {
                                        update((next) => {
                                          next.content[sectionIndex]!.questions[questionIndex]!.options.splice(optionIndex, 1)
                                        })
                                      }
                                    }}
                                    disabled={question.options.length <= 2}
                                    className="p-2 text-red-500 disabled:opacity-30"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                        {isSkdProfile && question.questionType === 'weighted_choice' && (() => {
                          const check = validateTkpOptionPoints(question.options)
                          if (!check.valid) {
                            return <p className="mt-2 text-xs font-semibold text-rose-600">{check.error}</p>
                          }
                          return null
                        })()}
                        {!isSkdProfile && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => addOption(sectionIndex, questionIndex)}
                              disabled={question.options.length >= 6}
                              className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--hx-cddbf0)] px-3 py-2 text-xs font-bold text-brand-700 disabled:opacity-40"
                            >
                              <CirclePlus className="h-3.5 w-3.5" />Pilihan
                            </button>
                          </div>
                        )}
                        <label className="mt-3 block text-xs font-bold text-[color:var(--hx-526987)]">Pembahasan
                          <AutoResizeTextarea value={question.explanation} onValueChange={(value) => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.explanation = value })} onChange={(event) => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.explanation = event.target.value })} required rows={6} className="mt-1.5 w-full rounded-lg border border-[color:var(--hx-d7e2f1)] px-3 py-2 text-sm font-normal text-justify" placeholder="Jelaskan mengapa jawaban tersebut benar" />
                          <span className="mt-1 block font-normal text-[color:var(--hx-7184a1)]">Tekan Tab di awal paragraf untuk menjorokkan teks. Untuk poin seperti pada gambar, awali setiap baris dengan tanda - dan spasi. Contoh: - 6 × 2 − 1 = 11. Teks tebal tetap bisa memakai *Sumedang atau *kata atau frasa*.</span>
                        </label>
                        <div className="mt-3">
                          <TryoutImageEditor imageId={question.explanationImageId} label="Gambar pembahasan (opsional)" busy={uploadingImage === `${sectionIndex}-${questionIndex}-explanationImageId`} onUpload={(file) => void uploadImage(file, sectionIndex, questionIndex, 'explanationImageId')} onRemove={() => update((next) => { next.content[sectionIndex]!.questions[questionIndex]!.explanationImageId = null })} />
                        </div>
                        {questionErrors[question.id] && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{questionErrors[question.id]}</p>}
                        <div className="mt-4 flex items-center justify-end gap-3 border-t border-[color:var(--hx-edf2f8)] pt-4">
                          {savedQuestionIds.has(question.id) && <span className="text-xs font-semibold text-emerald-700">Tersimpan</span>}
                          <button type="button" onClick={() => saveQuestion(sectionIndex, questionIndex)} disabled={loading || savingQuestionId !== null || uploadingImage !== null} className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--hx-173052)] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-60">
                            {savingQuestionId === question.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            {savingQuestionId === question.id ? 'Menyimpan…' : 'Simpan soal'}
                          </button>
                        </div>
                      </>}
                    </article>
                  ))}
                </div>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => addQuestion(sectionIndex)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[color:var(--hx-bfd3f1)] bg-white px-4 py-2.5 text-xs font-bold text-brand-700">
                    <FileQuestion className="h-4 w-4" />Buat soal baru
                  </button>
                  {isSkdProfile && (
                    <select
                      value={bankSubtopicFilter}
                      onChange={(event) => setBankSubtopicFilter(event.target.value)}
                      className="rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-xs text-[color:var(--hx-405778)]"
                    >
                      <option value="all">Semua sub-materi bank</option>
                      <option value="__unlabeled__">Tanpa sub-materi</option>
                      {SKD_SUBTOPICS.map((sub) => {
                        const count = initialQuestionBank.filter((q) => q.subtopicSlug === sub.slug).length
                        return (
                          <option key={sub.slug} value={sub.slug}>
                            {sub.groupName ? `${sub.groupName} – ${sub.name}` : sub.name} ({count})
                          </option>
                        )
                      })}
                    </select>
                  )}
                  <select value={bankSelections[section.id] ?? ''} onChange={(event) => setBankSelections((current) => ({ ...current, [section.id]: event.target.value }))} className="min-w-0 flex-1 rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3 py-2.5 text-xs text-[color:var(--hx-405778)]">
                    <option value="">Pilih dari bank soal {sectionless ? 'kategori ini' : 'section ini'}</option>
                    {initialQuestionBank
                      .filter((question) => {
                        const matchesTopic = sectionless
                          ? (isSkdProfile && skdTopicFilter !== 'all'
                            ? question.topicSlug === skdTopicFilter
                            : isSkdProfile && skdPackageType === 'topic' && skdSelectedTopics.length > 0
                              ? skdSelectedTopics.includes(question.topicSlug as SkdTopicSlug)
                              : availableTopics.some((topic) => topic.slug === question.topicSlug))
                          : question.topicSlug === section.topicSlug
                        if (!matchesTopic) return false
                        if (isSkdProfile && bankSubtopicFilter !== 'all') {
                          if (bankSubtopicFilter === '__unlabeled__') return !question.subtopicSlug
                          return question.subtopicSlug === bankSubtopicFilter
                        }
                        return true
                      })
                      .map((question) => (
                        <option key={question.id} value={question.id}>
                          {question.subtopicSlug ? `[${findSubtopic(question.subtopicSlug)?.name || question.subtopicSlug}] ` : ''}
                          {question.prompt.slice(0, 90)}
                        </option>
                      ))}
                  </select>
                  <button type="button" disabled={!bankSelections[section.id]} onClick={() => addQuestionFromBank(sectionIndex)} className="rounded-xl bg-[color:var(--hx-edf4ff)] px-4 py-2.5 text-xs font-bold text-brand-700 disabled:opacity-40">
                    Tambahkan dari bank
                  </button>
                </div>
              </section>
            )
          })}
        </div>
        {!sectionless && !(isCpnsCategory || isSkdProfile) && <button type="button" onClick={addSection} disabled={draft.content.length >= 12} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-dashed border-[color:var(--hx-9dbcf2)] bg-[color:var(--hx-f7faff)] px-4 py-3 text-sm font-bold text-brand-700"><CirclePlus className="h-4 w-4" />Tambah section</button>}

        <div className="mt-6 flex flex-col gap-4 border-t border-[color:var(--hx-e7eef8)] pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-4">
            <label className="text-sm font-semibold text-[color:var(--hx-20375c)]">Status
              <select
                value={draft.status}
                onChange={(event) => update((next) => { next.status = event.target.value as 'draft' | 'published' })}
                className="mt-1.5 block rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3"
              >
                <option value="draft">Draft</option>
                <option
                  value="published"
                  disabled={Boolean(isSkdProfile && skdReadiness && !skdReadiness.ready)}
                >
                  {isSkdProfile && skdReadiness && !skdReadiness.ready ? 'Publik (Lengkapi syarat SKD)' : 'Publik'}
                </option>
              </select>
            </label>
            <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-[color:var(--hx-20375c)]">
              <input type="checkbox" checked={draft.shuffleQuestions} onChange={(event) => update((next) => { next.shuffleQuestions = event.target.checked })} />
              Acak urutan soal
            </label>
          </div>
          <button disabled={loading || savingQuestionId !== null || uploadingImage !== null} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white disabled:opacity-60">
            {loading || savingQuestionId || uploadingImage ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan Modul
          </button>
        </div>
      </form>

      <aside className="min-w-0 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-[color:var(--hx-091b4a)]">Daftar modul</h2>
            <p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{initialExams.length} modul buatan admin</p>
          </div>
          <Link href="/tryout" target="_blank" className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700">Lihat publik <Eye className="h-4 w-4" /></Link>
        </div>
        <div className="mt-5 space-y-3">
          {initialExams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[color:var(--hx-cbdcf3)] px-5 py-10 text-center">
              <BookOpenCheck className="mx-auto h-8 w-8 text-[color:var(--hx-78a4e9)]" />
              <p className="mt-3 text-sm font-bold">Belum ada modul</p>
              <p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Gunakan contoh untuk memulai lebih cepat.</p>
            </div>
          ) : initialExams.map((exam) => (
            <article key={exam.id} className="rounded-xl border border-[color:var(--hx-e1eaf6)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${exam.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{exam.status === 'published' ? 'PUBLIK' : 'DRAFT'}</span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-700">{TRYOUT_ACCESS_TYPES.find((item) => item.value === exam.accessType)?.label.toUpperCase()}</span>
                    {exam.mode === 'simulation' && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-extrabold text-violet-700">SIMULASI</span>}
                  </div>
                  <h3 className="mt-2 font-bold leading-6 text-heading">{exam.title}</h3>
                  <p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">{exam.category} · {exam.content.length === 1 && exam.content[0]?.sectionless ? 'Tanpa section' : exam.content.length + ' section'} · {exam.content.reduce((total, section) => total + section.questions.length, 0)} soal · {exam.durationMinutes} menit</p>
                  {exam.mode === 'simulation' && exam.simulationOpensAt && exam.simulationClosesAt && (
                    <p className="mt-1 text-[11px] font-medium text-[color:var(--hx-526987)]">
                      {formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}
                      {typeof exam.rankedAttemptCount === 'number' && exam.rankedAttemptCount > 0 ? ` · ${exam.rankedAttemptCount} peserta` : ''}
                    </p>
                  )}
                </div>
                {exam.status === 'published' && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
              </div>
              <div className="mt-4 flex gap-2 border-t border-[color:var(--hx-edf2f8)] pt-3">
                <button type="button" onClick={() => edit(exam)} className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-edf4ff)] px-3 py-2 text-xs font-bold text-brand-700"><Pencil className="h-3.5 w-3.5" />Edit</button>
                {exam.status === 'published' && <Link href={`/tryout/${exam.slug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--hx-dbe6f5)] px-3 py-2 text-xs font-bold text-[color:var(--hx-526987)]"><Eye className="h-3.5 w-3.5" />Buka</Link>}
                <button type="button" onClick={() => setPendingDelete(exam)} className="ml-auto p-2 text-red-600"><Trash2 className="h-4 w-4" /></button>
              </div>
            </article>
          ))}
        </div>
      </aside>
    </div>

    {/* Modal Impor Soal SKD */}
    {importModalOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
        <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-[color:var(--hx-e5effb)] px-5 py-4">
            <div>
              <h3 className="font-extrabold text-[color:var(--hx-091b4a)]">Impor Soal SKD CPNS</h3>
              <p className="text-xs text-[color:var(--hx-607ca7)]">Tempel data dari spreadsheet atau unggah berkas .csv</p>
            </div>
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
              <span className="text-xs text-blue-800">
                Gunakan format header baku: <code>topik,pertanyaan,opsi_a..opsi_e,kunci,poin_a..poin_e,pembahasan</code>
              </span>
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-xs font-bold text-brand-700 shadow-sm hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh templat CSV
              </button>
            </div>

            <div className="flex gap-2 border-b border-[color:var(--hx-edf2f8)]">
              <button
                type="button"
                onClick={() => setImportInputMethod('paste')}
                className={`border-b-2 pb-2 text-xs font-bold transition-all ${
                  importInputMethod === 'paste'
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-[color:var(--hx-607ca7)] hover:text-[color:var(--hx-173052)]'
                }`}
              >
                Tempel dari Spreadsheet (Excel / Google Sheets)
              </button>
              <button
                type="button"
                onClick={() => setImportInputMethod('file')}
                className={`border-b-2 pb-2 text-xs font-bold transition-all ${
                  importInputMethod === 'file'
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-[color:var(--hx-607ca7)] hover:text-[color:var(--hx-173052)]'
                }`}
              >
                Unggah File CSV
              </button>
            </div>

            {importInputMethod === 'paste' ? (
              <div>
                <label className="text-xs font-bold text-[color:var(--hx-20375c)]">
                  Tempel teks tabel di sini (termasuk baris header):
                  <textarea
                    value={importText}
                    onChange={(e) => handleImportTextChange(e.target.value)}
                    rows={8}
                    placeholder={'topik\tpertanyaan\topsi_a\topsi_b\topsi_c\topsi_d\topsi_e\tkunci\tpoin_a\tpoin_b\tpoin_c\tpoin_d\tpoin_e\tpembahasan\ntwk\tSoal 1\tA\tB\tC\tD\tE\tA\t\t\t\t\t\tPembahasan...'}
                    className="mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] p-3 font-mono text-xs text-[color:var(--hx-20375c)]"
                  />
                </label>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-f8fbff)] p-6 text-center">
                <Upload className="mx-auto h-8 w-8 text-[color:var(--hx-78a4e9)]" />
                <p className="mt-2 text-xs font-bold text-[color:var(--hx-20375c)]">Pilih berkas CSV dari komputer</p>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleImportFile(file)
                  }}
                  className="mt-3 block w-full text-xs text-slate-500 file:mr-4 file:rounded-xl file:border-0 file:bg-[color:var(--hx-eaf3ff)] file:px-4 file:py-2 file:text-xs file:font-bold file:text-brand-700 hover:file:bg-[color:var(--hx-dbe9ff)]"
                />
              </div>
            )}

            {/* Error Display */}
            {importParsed && !importParsed.valid && importParsed.errors.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <div className="flex items-center gap-2 text-rose-800">
                  <AlertTriangle className="h-4 w-4" />
                  <p className="text-xs font-bold">Impor ditolak karena terdapat galat (mode all-or-nothing):</p>
                </div>
                <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1 text-xs text-rose-700">
                  {importParsed.errors.map((err, i) => (
                    <li key={i} className="list-disc ml-4">{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Success Preview */}
            {importParsed && importParsed.valid && (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  <span className="font-bold">Format valid:</span> Berhasil membaca {importParsed.questions.length} butir soal (
                  TWK: {importParsed.questions.filter((q) => q.topicSlug === 'twk').length},
                  TIU: {importParsed.questions.filter((q) => q.topicSlug === 'tiu').length},
                  TKP: {importParsed.questions.filter((q) => q.topicSlug === 'tkp').length}
                  ).
                </div>

                <div className="overflow-x-auto rounded-xl border border-[color:var(--hx-e1eaf6)]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[color:var(--hx-f0f6ff)] text-[color:var(--hx-3b5577)]">
                      <tr>
                        <th className="p-2.5">No</th>
                        <th className="p-2.5">Materi</th>
                        <th className="p-2.5">Pertanyaan</th>
                        <th className="p-2.5">Kunci / Bobot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--hx-edf3fc)]">
                      {importParsed.questions.slice(0, 5).map((q, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5 font-bold text-[color:var(--hx-526987)]">{idx + 1}</td>
                          <td className="p-2.5 uppercase font-bold text-brand-700">{q.topicSlug}</td>
                          <td className="p-2.5 text-[color:var(--hx-20375c)] truncate max-w-xs">{q.prompt}</td>
                          <td className="p-2.5 text-[color:var(--hx-526987)]">
                            {q.questionType === 'single_correct'
                              ? `Kunci: ${String.fromCharCode(65 + Math.max(0, q.options.findIndex((o: { isCorrect?: boolean }) => o.isCorrect)))}`
                              : `Bobot: ${q.options.map((o: { scoreValue?: number | null }) => o.scoreValue).join('-')}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {importParsed.questions.length > 5 && (
                    <p className="p-2.5 text-center text-xs text-[color:var(--hx-7184a1)] bg-[color:var(--hx-fafcff)]">
                      ... dan {importParsed.questions.length - 5} soal lainnya.
                    </p>
                  )}
                </div>

                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold text-[color:var(--hx-20375c)]">Opsi penyimpanan:</p>
                  <label className="flex items-center gap-2 text-xs text-[color:var(--hx-405778)]">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'append'}
                      onChange={() => setImportMode('append')}
                    />
                    Tambahkan ke soal yang sudah ada ({draft.content[0]?.questions.length ?? 0} soal saat ini)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[color:var(--hx-405778)]">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    Ganti seluruh soal modul dengan soal baru ini
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[color:var(--hx-e5effb)] px-5 py-4">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="rounded-xl border border-[color:var(--hx-dce8f7)] bg-white px-4 py-2.5 text-xs font-bold text-[color:var(--hx-526987)] hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!importParsed || !importParsed.valid || importParsed.questions.length === 0}
              onClick={applyImport}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50 hover:bg-brand-700"
            >
              Terapkan Impor ({importParsed?.valid ? importParsed.questions.length : 0} Soal)
            </button>
          </div>
        </div>
      </div>
    )}

    <ConfirmationDialog open={pendingDelete !== null} variant="danger" title="Hapus tryout ini?" description="Paket tryout akan dihapus. Soal bank yang masih digunakan paket lain tetap disimpan." confirmLabel="Ya, Hapus Tryout" cancelLabel="Batal" busy={loading} details={pendingDelete ? <p className="font-bold text-[color:var(--hx-263756)]">{pendingDelete.title}</p> : null} onCancel={() => { if (!loading) setPendingDelete(null) }} onConfirm={remove} />
  </>
}
