'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyPlusIcon,
  EyeIcon,
  LanguagesIcon,
  LoaderCircleIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SlidersIcon,
  UsersIcon,
  WandSparklesIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  AwardIcon,
  GraduationCapIcon,
  LayoutTemplateIcon,
  RocketIcon,
  SparklesIcon,
} from '@/components/ui/theme-icons'
import { BriefcaseBusinessIcon, DownloadIcon, FileTextIcon, TargetIcon, Trash2Icon, UserRoundIcon } from '@/components/ui/illustrated-icons'

import { Button } from '@/components/ui/button'
import type {
  ResumeDescriptionReview,
  ResumeDescriptionSection,
} from '@/features/resume-builder/schemas/resume.schema'
import type { ResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'
import { buildTranslatedDraftTitle } from '@/features/resume-builder/services/resume-translation.service'
import type { SuggestedResumeSkill } from '@/features/resume-builder/services/skill-suggestion.service'
import { cn } from '@/lib/utils'
import {
  calculateResumeCompletion,
  createResumeTemplateSampleContent,
} from '../lib/defaults'
import { getResumeSectionOrder, moveResumeSection, RESUME_SECTION_NAMES } from '../lib/section-order'
import { RESUME_EXPERIENCE_TYPES } from '../types'
import type {
  ResumeCertification, ResumeContent, ResumeDateFormat, ResumeEducation, ResumeExperience,
  ResumeLanguage, ResumeOrganization, ResumeProject, ResumeSectionKey, ResumeTemplateKey,
} from '../types'
import { ResumePreview } from './ResumePreview'

interface ResumeBuilderProps {
  resumeId: string
  initialTitle: string
  initialTemplateKey: ResumeTemplateKey
  initialEditorStep: number
  initialContent: ResumeContent
  optimizationPrice: number
  aiPassDurationDays: number
  aiPassBonusCredits: number
  initialAiPass: ResumeAiPassSummary
}

interface ActiveDescriptionReview {
  sectionType: ResumeDescriptionSection
  itemId: string
  title: string
  review: ResumeDescriptionReview
  originalDescription: string
  sourceSnapshot: string
}

interface AppliedDescription {
  sectionType: ResumeDescriptionSection
  itemId: string
  originalDescription: string
  appliedDescription: string
}

function descriptionItem(content: ResumeContent, sectionType: ResumeDescriptionSection, itemId: string) {
  if (sectionType === 'experience') return content.experiences.find((item) => item.id === itemId)
  if (sectionType === 'organization') return content.organizations.find((item) => item.id === itemId)
  if (sectionType === 'project') return content.projects.find((item) => item.id === itemId)
  return content.education.find((item) => item.id === itemId)
}

function descriptionSnapshot(content: ResumeContent, sectionType: ResumeDescriptionSection, itemId: string, instruction: string) {
  const format = sectionType === 'experience'
    ? content.experienceFormat
    : sectionType === 'organization'
      ? content.organizationFormat
      : sectionType === 'project'
        ? content.projectFormat
        : null
  return JSON.stringify({ item: descriptionItem(content, sectionType, itemId), target: content.target, language: content.language, format, instruction })
}

function defaultDraftTitle(content: ResumeContent) {
  return `CV ${content.target.role || content.personal.fullName || 'Baru'}`.slice(0, 160)
}

const steps = [
  { label: 'Template', icon: LayoutTemplateIcon },
  { label: 'Target Karier', icon: TargetIcon },
  { label: 'Lengkapi Data CV', icon: UserRoundIcon },
  { label: 'Preview', icon: DownloadIcon },
] as const

const dateFormatOptions: Array<{ value: ResumeDateFormat; label: string }> = [
  { value: 'month-year-long', label: 'Oktober 2026' },
  { value: 'month-year-short', label: 'Okt 2026' },
  { value: 'month-year-numeric', label: '10/2026' },
]

const educationLevels = [
  { value: 'SD', label: 'SD / Sederajat' },
  { value: 'SMP', label: 'SMP / Sederajat' },
  { value: 'SMA/SMK', label: 'SMA / SMK / Sederajat' },
  { value: 'D1', label: 'Diploma 1 (D1)' },
  { value: 'D2', label: 'Diploma 2 (D2)' },
  { value: 'D3', label: 'Diploma 3 (D3)' },
  { value: 'D4', label: 'Diploma 4 (D4)' },
  { value: 'S1', label: 'Sarjana (S1)' },
  { value: 'S2', label: 'Magister (S2)' },
  { value: 'S3', label: 'Doktor (S3)' },
  { value: 'Profesi', label: 'Pendidikan Profesi' },
  { value: 'Lainnya', label: 'Lainnya' },
] as const

const templates: Array<{ key: ResumeTemplateKey; title: string; description: string; tone: string }> = [
  { key: 'professional', title: 'Profesional', description: 'Format klasik satu kolom dengan tipografi formal dan ATS-friendly.', tone: 'border-blue-200 bg-blue-50/50' },
  { key: 'modern', title: 'Modern', description: 'Dua kolom rapi untuk memisahkan profil, keahlian, dan pengalaman.', tone: 'border-sky-200 bg-sky-50/50' },
  { key: 'minimalist', title: 'Minimalis', description: 'Monokrom, lega, dan fokus pada isi serta keterbacaan.', tone: 'border-slate-200 bg-slate-50/70' },
  { key: 'creative', title: 'Kreatif', description: 'Aksen biru modern tanpa mengurangi keterbacaan ATS.', tone: 'border-violet-200 bg-violet-50/50' },
]

const templateSampleContent = createResumeTemplateSampleContent()

const inputClass = 'mt-1.5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] bg-white px-3.5 py-3 text-sm text-[color:var(--hx-091b4a)] outline-none placeholder:text-[color:var(--hx-9aa8bd)] focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

function Field({ label, required, htmlFor, children }: { label: string; required?: boolean; htmlFor?: string; children: React.ReactNode }) {
  if (htmlFor) return <div className="block text-sm font-semibold text-[color:var(--hx-233657)]"><label htmlFor={htmlFor}>{label}{required && <span className="ml-1 text-red-500">*</span>}</label>{children}</div>
  return <label className="block text-sm font-semibold text-[color:var(--hx-233657)]">{label}{required && <span className="ml-1 text-red-500">*</span>}{children}</label>
}

function DescriptionAiButton({ loading, disabled, hasAccess, onClick }: {
  loading: boolean
  disabled: boolean
  hasAccess: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[color:var(--hx-25334d)] transition hover:bg-[color:var(--hx-f1f5fb)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" /> : <SparklesIcon className="h-3.5 w-3.5" />}
      {loading ? 'Menyiapkan usulan...' : hasAccess ? 'Perbaiki dengan AI' : 'Lihat Paket Langkah Go'}
    </button>
  )
}

function AdvancedPromptToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      title="Instruksi khusus untuk AI"
      className="inline-flex items-center gap-2 rounded-full border border-[color:var(--hx-e2e6ed)] bg-white px-4 py-2 text-sm font-medium text-[color:var(--hx-687386)] transition hover:border-[color:var(--hx-bdd0ec)] hover:bg-[color:var(--hx-f8fbff)]"
    >
      <SlidersIcon className="h-3.5 w-3.5" />
      {open ? 'Tutup Instruksi' : 'Instruksi Khusus'}
    </button>
  )
}

function CustomInstructionField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <div className="mt-3 rounded-xl border border-[color:var(--hx-e2e6ed)] bg-[color:var(--hx-fafbfd)] p-3">
      <label className="block text-xs font-semibold text-[color:var(--hx-344866)]">Instruksi khusus untuk AI (opsional)</label>
      <textarea className={`${inputClass} mt-2`} rows={2} maxLength={500} value={value} onChange={(event) => onChange(event.target.value)} placeholder="Contoh: fokuskan pada kemampuan analisis data dan tonjolkan pengalaman membangun dashboard" />
      <p className="mt-1 text-[11px] text-[color:var(--hx-7184a1)]">AI tetap tidak akan mengarang fakta — instruksi ini hanya mengarahkan gaya dan fokus tulisan. Maksimal 500 karakter.</p>
    </div>
  )
}

// Tipe deskripsi per kartu: bullet point (Enter = poin baru) atau paragraf bebas.
function DescriptionFormatSelect({ value, onChange, scope }: {
  value: 'bullet' | 'paragraph'
  onChange: (next: 'bullet' | 'paragraph') => void
  scope: string
}) {
  return (
    <label
      className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-[color:var(--hx-7b8595)]"
      title={`Format ini berlaku untuk semua ${scope}.`}
    >
      Format bagian
      <select
        className="cursor-pointer rounded-full border border-[color:var(--hx-e2e6ed)] bg-white px-3 py-2 text-sm font-medium text-[color:var(--hx-25334d)] outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        value={value}
        onChange={(event) => onChange(event.target.value as 'bullet' | 'paragraph')}
        aria-label={`Format deskripsi semua ${scope}`}
      >
        <option value="bullet">Bullet point</option>
        <option value="paragraph">Paragraf</option>
      </select>
    </label>
  )
}

function DescriptionEditor({ id, label, format, formatScope, onFormatChange, value, onChange, placeholder, hint, rows, actions, instruction }: {
  id: string
  label: string
  format?: 'bullet' | 'paragraph'
  formatScope?: string
  onFormatChange?: (next: 'bullet' | 'paragraph') => void
  value: string
  onChange: (next: string) => void
  placeholder: string
  hint?: string
  rows: number
  actions: React.ReactNode
  instruction?: React.ReactNode
}) {
  return (
    <div className="mt-5 rounded-[20px] border border-[color:var(--hx-e3e7ee)] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-[color:var(--hx-26334a)]">{label}</label>
        {format && onFormatChange && <DescriptionFormatSelect value={format} onChange={onFormatChange} scope={formatScope || label.toLowerCase()} />}
      </div>
      <textarea
        id={id}
        className="mt-4 min-h-32 w-full resize-y rounded-2xl border border-[color:var(--hx-e3e7ee)] bg-white px-4 py-3.5 text-sm leading-6 text-[color:var(--hx-24324a)] outline-none placeholder:text-[color:var(--hx-8f98a7)] focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {hint && <p className="mt-1.5 text-xs leading-5 text-[color:var(--hx-7b879a)]">{hint}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div>
      {instruction}
    </div>
  )
}

function splitTags(value: string) {
  return value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 50)
}

function monthInputValue(value: string) {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value

  const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(value.trim())
  if (!match) return ''
  const monthAliases: Record<string, string> = {
    jan: '01', januari: '01', feb: '02', februari: '02', mar: '03', maret: '03',
    apr: '04', april: '04', mei: '05', may: '05', jun: '06', juni: '06', jul: '07', juli: '07',
    agu: '08', agt: '08', agustus: '08', aug: '08', sep: '09', september: '09',
    okt: '10', oktober: '10', oct: '10', nov: '11', november: '11', des: '12', desember: '12', dec: '12',
  }
  const month = monthAliases[match[1].toLowerCase()]
  return month ? `${match[2]}-${month}` : ''
}

// Tanggal dari draft AI bisa berupa rentang teks bebas (mis. "2020-2024")
// yang tidak bisa ditampilkan input type="month" — fallback ke input teks.
function FlexibleDateInput({ value, onChange, disabled }: { value: string; onChange: (next: string) => void; disabled?: boolean }) {
  const parsed = monthInputValue(value)
  if (parsed || value.trim() === '') {
    return <input type="month" className={inputClass} value={parsed} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
  }
  return <input type="text" className={inputClass} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} aria-label="Tanggal (format bebas)" />
}

function TagInput({ value, onCommit, placeholder, inputId }: {
  value: string[]
  onCommit: (value: string[]) => void
  placeholder: string
  inputId: string
}) {
  const [draft, setDraft] = React.useState('')

  function addDraft(rawValue = draft) {
    const additions = splitTags(rawValue)
    if (additions.length === 0) return
    onCommit(Array.from(new Set([...value, ...additions])).slice(0, 50))
    setDraft('')
  }

  return (
    <div className="mt-1.5 rounded-xl border border-[color:var(--hx-cddbf0)] bg-white p-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {value.map((skill) => (
            <span key={skill} className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--hx-eaf2ff)] px-2.5 py-1.5 text-xs font-semibold text-brand-700">
              {skill}
              <button type="button" onClick={() => onCommit(value.filter((item) => item !== skill))} className="rounded text-brand-500 hover:text-red-600" aria-label={`Hapus ${skill}`}><XIcon className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
      )}
      <input
        id={inputId}
        className="w-full border-0 bg-transparent px-1 py-1 text-sm text-[color:var(--hx-091b4a)] outline-none placeholder:text-[color:var(--hx-9aa8bd)]"
        value={draft}
        onChange={(event) => {
          const nextValue = event.target.value
          if (nextValue.endsWith(',')) addDraft(nextValue)
          else setDraft(nextValue)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            addDraft()
          }
        }}
        onBlur={() => addDraft()}
        placeholder={placeholder}
      />
    </div>
  )
}

function emptyExperience(): ResumeExperience {
  return { id: crypto.randomUUID(), company: '', role: '', location: '', experienceType: 'Pekerjaan Tetap', startDate: '', endDate: '', current: false, description: '' }
}

function emptyEducation(): ResumeEducation {
  return { id: crypto.randomUUID(), institution: '', degree: '', field: '', startYear: '', endYear: '', description: '' }
}

function emptyProject(): ResumeProject {
  return { id: crypto.randomUUID(), name: '', role: '', link: '', description: '' }
}

function emptyCertification(): ResumeCertification {
  return { id: crypto.randomUUID(), name: '', issuer: '', year: '' }
}

function emptyOrganization(): ResumeOrganization {
  return { id: crypto.randomUUID(), organization: '', role: '', startDate: '', endDate: '', current: false, description: '' }
}

function restoreEntry<T extends { id: string }>(items: T[], id: string, original?: T): T[] {
  return original ? items.map((item) => item.id === id ? original : item) : items.filter((item) => item.id !== id)
}

function EntryCard({ title, summary, saveLabel, collapsed, saving, onEdit, onCancel, onSave, onDelete, children }: {
  title: string
  summary: string
  saveLabel: string
  collapsed: boolean
  saving: boolean
  onEdit: () => void
  onCancel: () => void
  onSave: () => void
  onDelete: () => void
  children: React.ReactNode
}) {
  return (
    <div className={cn('rounded-[22px] border border-[color:var(--hx-e2e7ef)] bg-white shadow-[0_2px_12px_rgba(16,38,75,0.03)]', collapsed ? 'px-4 py-3.5' : 'p-4 sm:p-5')}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-sm font-semibold text-[color:var(--hx-1b2942)] sm:text-base" title={collapsed ? summary : title}>{collapsed ? summary : title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          {collapsed && <button type="button" onClick={onEdit} className="rounded-full border border-[color:var(--hx-e2e7ef)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[color:var(--hx-415879)] hover:bg-[color:var(--hx-f6f9fd)]" aria-label={`Edit ${title}`}>Edit</button>}
          {!collapsed && <button type="button" onClick={onDelete} className="rounded-lg p-2 text-[color:var(--hx-8a98ad)] hover:bg-red-50 hover:text-red-600" aria-label={`Hapus ${title.toLowerCase()}`}><Trash2Icon className="h-4 w-4" /></button>}
        </div>
      </div>
      {!collapsed && <>
        {children}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[color:var(--hx-edf0f4)] pt-4">
          <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl px-4 py-2.5 text-sm font-medium text-[color:var(--hx-87909e)] hover:bg-[color:var(--hx-f5f7fa)] disabled:opacity-50">Batal</button>
          <Button type="button" onClick={onSave} disabled={saving} className="rounded-full bg-[color:var(--hx-172238)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[color:var(--hx-263958)]">
            {saving ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <SaveIcon className="h-4 w-4" />}
            {saving ? 'Menyimpan...' : saveLabel}
          </Button>
        </div>
      </>}
    </div>
  )
}

export function ResumeBuilder({ resumeId, initialTitle, initialTemplateKey, initialEditorStep, initialContent, optimizationPrice, aiPassDurationDays, aiPassBonusCredits, initialAiPass }: ResumeBuilderProps) {
  const router = useRouter()
  const [step, setStep] = React.useState(() => Math.min(4, Math.max(1, Math.trunc(initialEditorStep))))
  const [title, setTitle] = React.useState(initialTitle)
  const [templateKey, setTemplateKey] = React.useState(initialTemplateKey)
  const [content, setContent] = React.useState(initialContent)
  const [collapsedCards, setCollapsedCards] = React.useState(() => new Set([
    ...initialContent.experiences.map((item) => `experience:${item.id}`),
    ...initialContent.organizations.map((item) => `organization:${item.id}`),
    ...initialContent.projects.map((item) => `project:${item.id}`),
    ...initialContent.education.map((item) => `education:${item.id}`),
    ...initialContent.certifications.map((item) => `certification:${item.id}`),
  ]))
  const [savingCardKey, setSavingCardKey] = React.useState<string | null>(null)
  const cardStartRef = React.useRef(new Map<string, {
    item: ResumeExperience | ResumeOrganization | ResumeProject | ResumeEducation | ResumeCertification | null
    format?: 'bullet' | 'paragraph'
  }>())
  const [saving, setSaving] = React.useState(false)
  const [optimizing, setOptimizing] = React.useState(false)
  const [suggestingSkills, setSuggestingSkills] = React.useState(false)
  const [skillSuggestions, setSkillSuggestions] = React.useState<{ items: SuggestedResumeSkill[]; sourceKey: string } | null>(null)
  const skillRequestKey = React.useRef(crypto.randomUUID())
  const skillRequestSource = React.useRef('')
  const [customPrompts, setCustomPrompts] = React.useState<Record<string, string>>({})
  const [openPrompts, setOpenPrompts] = React.useState<Record<string, boolean>>({})
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [errorVersion, setErrorVersion] = React.useState(0)
  const errorBannerRef = React.useRef<HTMLDivElement>(null)

  function showError(detail: string) {
    setError(detail)
    setErrorVersion((current) => current + 1)
  }

  // Banner error tampil di atas halaman yang panjang; pastikan terlihat.
  React.useEffect(() => {
    if (error && errorBannerRef.current) {
      requestAnimationFrame(() => {
        errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        errorBannerRef.current?.focus({ preventScroll: true })
      })
    }
  }, [error, errorVersion])
  const [aiPass, setAiPass] = React.useState(initialAiPass)
  const [reviewingDescriptionKey, setReviewingDescriptionKey] = React.useState<string | null>(null)
  const [descriptionReview, setDescriptionReview] = React.useState<ActiveDescriptionReview | null>(null)
  const [editedSuggestion, setEditedSuggestion] = React.useState('')
  const [lastAppliedDescription, setLastAppliedDescription] = React.useState<AppliedDescription | null>(null)
  const [translatingMode, setTranslatingMode] = React.useState<'replace' | 'copy' | null>(null)
  const [previousBeforeTranslate, setPreviousBeforeTranslate] = React.useState<ResumeContent | null>(null)
  const optimizeRequestKey = React.useRef(crypto.randomUUID())
  const translateRequestKey = React.useRef(crypto.randomUUID())
  const completion = calculateResumeCompletion(content)
  const sectionOrder = getResumeSectionOrder(content)
  const sectionHasContent: Record<ResumeSectionKey, boolean> = {
    summary: Boolean(content.summary.trim()),
    experience: content.experiences.length > 0,
    skills: content.skills.length > 0 || content.languages.length > 0,
    projects: content.projects.length > 0,
    organizations: content.organizations.length > 0,
    education: content.education.length > 0,
    certifications: content.certifications.length > 0,
  }
  const skillSourceKey = JSON.stringify({
    role: content.target.role,
    language: content.language,
    experiences: content.experiences,
    projects: content.projects,
    organizations: content.organizations,
    education: content.education,
  })
  const hasSkillSource = [...content.experiences, ...content.projects, ...content.organizations, ...content.education]
    .some((entry) => entry.description.trim().length >= 15)
  const previewContent = step === 1 ? templateSampleContent : content
  const aiQuotaUnavailable = aiPass.status === 'suspended'
    || (aiPass.hasAccess && aiPass.remainingToday <= 0)

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const showPreview = params.get('view') === 'preview'
    const printImmediately = params.get('print') === '1'
    const focus = params.get('focus')
    const stepParam = params.get('step')

    if (showPreview || printImmediately) {
      setStep(4)
      if (!printImmediately) return

      const timeoutId = window.setTimeout(() => window.print(), 600)
      return () => window.clearTimeout(timeoutId)
    }

    if (focus?.startsWith('exp:')) {
      const expId = focus.slice(4)
      setStep(3)
      setCollapsedCards((current) => {
        const next = new Set(current)
        next.delete(`experience:${expId}`)
        return next
      })
      const timeoutId = window.setTimeout(() => {
        const el = document.getElementById(`experience-description-${expId}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          el.focus({ preventScroll: true })
        }
      }, 120)
      return () => window.clearTimeout(timeoutId)
    }

    if (stepParam) {
      const parsedStep = Number(stepParam)
      if (Number.isInteger(parsedStep) && parsedStep >= 1 && parsedStep <= 4) {
        setStep(parsedStep)
      }
    }
  }, [])

  React.useEffect(() => {
    if (!previewOpen && !descriptionReview) return
    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewOpen(false)
        setDescriptionReview(null)
      }
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [previewOpen, descriptionReview])

  function validateCurrentStep() {
    if (step === 2 && content.target.role.trim().length < 2) return 'Target posisi wajib diisi.'
    if (step === 3 && !content.personal.fullName.trim()) return 'Kolom Nama lengkap wajib diisi.'
    if (step === 3 && !content.personal.email.trim()) return 'Kolom Email wajib diisi.'
    if (step === 3 && content.skills.length === 0) return 'Tambahkan minimal satu skill.'
    return null
  }

  const draftPayload = {
    title: title.trim() || defaultDraftTitle(content),
    templateKey,
    editorStep: step,
    content,
  }
  const latestDraftRef = React.useRef(draftPayload)
  latestDraftRef.current = draftPayload
  const currentSnapshot = JSON.stringify(draftPayload)
  const lastSavedSnapshotRef = React.useRef(JSON.stringify({
    title: initialTitle.trim() || defaultDraftTitle(initialContent),
    templateKey: initialTemplateKey,
    editorStep: Math.min(4, Math.max(1, Math.trunc(initialEditorStep))),
    content: initialContent,
  }))
  const saveQueueRef = React.useRef<Promise<boolean>>(Promise.resolve(true))
  const [saveStatus, setSaveStatus] = React.useState<'saved' | 'pending' | 'saving' | 'error'>('saved')
  const [saveError, setSaveError] = React.useState<string | null>(null)
  const lastAutosaveErrorRef = React.useRef<string | null>(null)
  const [lastSavedLabel, setLastSavedLabel] = React.useState<string | null>(null)

  async function persistDraft(payload: typeof draftPayload, silent: boolean): Promise<boolean> {
    const snapshot = JSON.stringify(payload)
    const task = saveQueueRef.current.catch(() => false).then(async () => {
      // Perubahan yang lebih baru sudah menggantikan autosave ini saat masih antre.
      if (silent && snapshot !== JSON.stringify(latestDraftRef.current)) return true
      if (snapshot === lastSavedSnapshotRef.current) {
        setSaveStatus('saved')
        return true
      }
      setSaving(true)
      setSaveStatus('saving')
      try {
        const requestBody = JSON.stringify({ ...payload, saveMode: silent ? 'autosave' : 'manual' })
        const response = await fetch(`/api/resumes/${resumeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          keepalive: silent && requestBody.length < 60_000,
        })
        const body = await response.json().catch(() => null)
        if (!response.ok) throw new Error(body?.error ?? 'Draft belum berhasil disimpan.')
        lastSavedSnapshotRef.current = snapshot
        setSaveError(null)
        if (lastAutosaveErrorRef.current) {
          const previousError = lastAutosaveErrorRef.current
          lastAutosaveErrorRef.current = null
          setError((current) => current === previousError ? null : current)
        }
        if (snapshot === JSON.stringify(latestDraftRef.current)) {
          setSaveStatus('saved')
          setLastSavedLabel(new Date(body?.savedAt ?? Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))
        } else {
          setSaveStatus('pending')
        }
        return true
      } catch (cause) {
        const detail = cause instanceof Error ? cause.message : 'Draft belum berhasil disimpan.'
        if (silent && snapshot !== JSON.stringify(latestDraftRef.current)) {
          setSaveStatus('pending')
          return false
        }
        setSaveStatus('error')
        setSaveError(detail)
        if (silent) {
          if (lastAutosaveErrorRef.current !== detail) {
            lastAutosaveErrorRef.current = detail
            showError(detail)
          }
        } else {
          showError(detail)
        }
        return false
      } finally {
        setSaving(false)
      }
    })
    saveQueueRef.current = task
    return task
  }

  async function saveDraft(editorStep = step, options: { silent?: boolean } = {}) {
    if (!options.silent) {
      setError(null)
      setMessage(null)
    }
    const saved = await persistDraft({ ...latestDraftRef.current, editorStep }, Boolean(options.silent))
    if (saved && !options.silent && JSON.stringify(latestDraftRef.current) === lastSavedSnapshotRef.current) {
      setMessage('Draft tersimpan')
    }
    return saved
  }

  async function saveCard(key: string) {
    const snapshot = JSON.stringify(latestDraftRef.current)
    setSavingCardKey(key)
    try {
      const saved = await saveDraft()
      if (saved && lastSavedSnapshotRef.current === snapshot && JSON.stringify(latestDraftRef.current) === snapshot) {
        cardStartRef.current.delete(key)
        setCollapsedCards((current) => new Set(current).add(key))
      }
    } finally {
      setSavingCardKey(null)
    }
  }

  function editCard(key: string, item: ResumeExperience | ResumeOrganization | ResumeProject | ResumeEducation | ResumeCertification) {
    const format = key.startsWith('experience:') ? content.experienceFormat
      : key.startsWith('organization:') ? content.organizationFormat
        : key.startsWith('project:') ? content.projectFormat : undefined
    cardStartRef.current.set(key, { item: structuredClone(item), format })
    setCollapsedCards((current) => {
      const next = new Set(current)
      next.delete(key)
      return next
    })
  }

  function cancelCard(key: string) {
    const [section, id] = key.split(':')
    const snapshot = cardStartRef.current.get(key)
    const original = snapshot?.item
    setContent((current) => {
      if (section === 'experience') return { ...current, experiences: restoreEntry(current.experiences, id, original as ResumeExperience | undefined), experienceFormat: snapshot?.format ?? current.experienceFormat }
      if (section === 'organization') return { ...current, organizations: restoreEntry(current.organizations, id, original as ResumeOrganization | undefined), organizationFormat: snapshot?.format ?? current.organizationFormat }
      if (section === 'project') return { ...current, projects: restoreEntry(current.projects, id, original as ResumeProject | undefined), projectFormat: snapshot?.format ?? current.projectFormat }
      if (section === 'education') return { ...current, education: restoreEntry(current.education, id, original as ResumeEducation | undefined) }
      if (section === 'certification') return { ...current, certifications: restoreEntry(current.certifications, id, original as ResumeCertification | undefined) }
      return current
    })
    cardStartRef.current.delete(key)
    setCollapsedCards((current) => new Set(current).add(key))
  }

  React.useEffect(() => {
    if (currentSnapshot === lastSavedSnapshotRef.current) {
      setSaveStatus('saved')
      return
    }
    setSaveStatus('pending')
    const timeoutId = window.setTimeout(() => {
      void persistDraft(latestDraftRef.current, true)
    }, 1500)
    return () => window.clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSnapshot])

  React.useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(latestDraftRef.current) !== lastSavedSnapshotRef.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])

  React.useEffect(() => {
    const flushOnLink = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('a[href]')) return
      if (JSON.stringify(latestDraftRef.current) !== lastSavedSnapshotRef.current) {
        void persistDraft(latestDraftRef.current, true)
      }
    }
    document.addEventListener('click', flushOnLink, true)
    return () => document.removeEventListener('click', flushOnLink, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden' && JSON.stringify(latestDraftRef.current) !== lastSavedSnapshotRef.current) {
        void persistDraft(latestDraftRef.current, true)
      }
    }
    const retryWhenOnline = () => {
      if (JSON.stringify(latestDraftRef.current) !== lastSavedSnapshotRef.current) {
        void persistDraft(latestDraftRef.current, true)
      }
    }
    document.addEventListener('visibilitychange', flushWhenHidden)
    window.addEventListener('online', retryWhenOnline)
    return () => {
      document.removeEventListener('visibilitychange', flushWhenHidden)
      window.removeEventListener('online', retryWhenOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function leaveEditor() {
    if (await saveDraft()) router.push('/dashboard/buat-cv')
  }

  const saveStatusText = saveStatus === 'saving'
    ? 'Menyimpan perubahan...'
    : saveStatus === 'pending'
      ? 'Perubahan belum tersimpan'
      : saveStatus === 'error'
        ? saveError ?? 'Gagal menyimpan. Coba Simpan Draft.'
        : lastSavedLabel ? `Tersimpan pukul ${lastSavedLabel}` : 'Semua perubahan tersimpan'
  const reviewStale = Boolean(descriptionReview && descriptionSnapshot(
    content,
    descriptionReview.sectionType,
    descriptionReview.itemId,
    customPrompts[`${descriptionReview.sectionType}:${descriptionReview.itemId}`]?.trim() || '',
  ) !== descriptionReview.sourceSnapshot)

  async function goNext() {
    const validationError = validateCurrentStep()
    if (validationError) {
      showError(validationError)
      return
    }
    const nextStep = Math.min(4, step + 1)
    const saved = await saveDraft(nextStep)
    if (saved) {
      setStep(nextStep)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function goBack() {
    if (step === 1) {
      await leaveEditor()
      return
    }
    const previousStep = Math.max(1, step - 1)
    const saved = await saveDraft(previousStep)
    if (saved) {
      setStep(previousStep)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function togglePrompt(key: string) {
    setOpenPrompts((current) => ({ ...current, [key]: !current[key] }))
  }

  function setCustomPrompt(key: string, value: string) {
    setCustomPrompts((current) => ({ ...current, [key]: value }))
  }

  async function optimizeWithAI() {
    if (!aiPass.hasAccess) {
      router.push('/dashboard/saldo#paket-langkah-go')
      return
    }

    setOptimizing(true)
    setError(null)
    setMessage(null)
    try {
      const response = await fetch('/api/resumes/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId,
          content,
          idempotencyKey: optimizeRequestKey.current,
          action: 'summary_and_skills',
          customInstruction: customPrompts['summary']?.trim() || undefined,
        }),
      })
      const body = await response.json().catch(() => null)
      if (body?.pass) setAiPass(body.pass as ResumeAiPassSummary)
      if (!response.ok || !body?.optimized) throw new Error(body?.error ?? 'Optimasi AI belum berhasil.')
      setContent((current) => ({
        ...current,
        summary: body.optimized.summary,
      }))
      setMessage('Ringkasan berhasil dirapikan. Periksa kembali sebelum menyimpan.')
      optimizeRequestKey.current = crypto.randomUUID()
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Optimasi AI belum berhasil.')
    } finally {
      setOptimizing(false)
    }
  }

  async function translateResume(mode: 'replace' | 'copy', targetLanguage: ResumeLanguage) {
    if (translatingMode) return
    if (!aiPass.hasAccess) {
      router.push('/dashboard/saldo#paket-langkah-go')
      return
    }

    setTranslatingMode(mode)
    setError(null)
    setMessage(null)
    const snapshot = content
    try {
      const response = await fetch('/api/resumes/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId,
          targetLanguage,
          idempotencyKey: translateRequestKey.current,
          content: snapshot,
        }),
      })
      const body = await response.json().catch(() => null)
      if (body?.pass) setAiPass(body.pass as ResumeAiPassSummary)
      if (!response.ok || !body?.translatedContent) {
        throw new Error(body?.error ?? 'Terjemahan CV belum berhasil.')
      }

      const translatedContent = body.translatedContent as ResumeContent
      translateRequestKey.current = crypto.randomUUID()

      if (mode === 'copy') {
        const nextTitle = buildTranslatedDraftTitle(title, targetLanguage)
        const createResponse = await fetch('/api/resumes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: nextTitle, templateKey }),
        })
        const createBody = await createResponse.json().catch(() => null)
        if (!createResponse.ok || !createBody?.resumeId) {
          throw new Error(createBody?.error ?? 'Salinan CV versi terjemahan belum berhasil dibuat.')
        }

        const newResumeId = String(createBody.resumeId)
        const saveCopyResponse = await fetch(`/api/resumes/${newResumeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: nextTitle,
            templateKey,
            editorStep: 4,
            content: translatedContent,
          }),
        })
        if (!saveCopyResponse.ok) {
          const saveCopyBody = await saveCopyResponse.json().catch(() => null)
          throw new Error(saveCopyBody?.error ?? 'Salinan CV belum berhasil disimpan.')
        }

        router.push(`/dashboard/buat-cv/${newResumeId}`)
        return
      }

      setPreviousBeforeTranslate(snapshot)
      setContent(translatedContent)
      setMessage(
        targetLanguage === 'en'
          ? 'Isi CV berhasil diterjemahkan ke Bahasa Inggris. Periksa hasil di preview atau klik Urungkan jika ingin kembali.'
          : 'Isi CV berhasil diterjemahkan ke Bahasa Indonesia. Periksa hasil di preview atau klik Urungkan jika ingin kembali.',
      )
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Terjemahan CV belum berhasil.')
    } finally {
      setTranslatingMode(null)
    }
  }

  function undoTranslate() {
    if (!previousBeforeTranslate) return
    setContent(previousBeforeTranslate)
    setPreviousBeforeTranslate(null)
    setMessage('Isi CV dikembalikan ke bahasa sebelum terjemahan.')
  }

  async function suggestSkills() {
    if (!aiPass.hasAccess) {
      router.push('/dashboard/saldo#paket-langkah-go')
      return
    }
    if (!hasSkillSource) {
      showError('Isi deskripsi pengalaman, proyek, atau organisasi terlebih dahulu agar AI bisa menyarankan skill.')
      return
    }
    if (skillRequestSource.current !== skillSourceKey) {
      skillRequestKey.current = crypto.randomUUID()
      skillRequestSource.current = skillSourceKey
    }
    setSuggestingSkills(true)
    setError(null)
    setMessage(null)
    try {
      const response = await fetch('/api/resumes/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId,
          content,
          action: 'suggest_skills',
          idempotencyKey: skillRequestKey.current,
        }),
      })
      const body = await response.json().catch(() => null)
      if (body?.pass) setAiPass(body.pass as ResumeAiPassSummary)
      if (!response.ok || !Array.isArray(body?.suggestions)) throw new Error(body?.error ?? 'Saran skill belum berhasil dibuat.')
      setSkillSuggestions({ items: body.suggestions as SuggestedResumeSkill[], sourceKey: skillSourceKey })
      skillRequestKey.current = crypto.randomUUID()
      setMessage(body.suggestions.length ? 'Saran skill siap diperiksa. Pilih yang benar-benar kamu kuasai.' : 'Belum ada skill tambahan yang didukung oleh deskripsi CV ini.')
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Saran skill belum berhasil dibuat.')
    } finally {
      setSuggestingSkills(false)
    }
  }

  function addSuggestedSkill(skill: string) {
    setContent((current) => {
      if (current.skills.length >= 50 || current.skills.some((item) => item.toLocaleLowerCase() === skill.toLocaleLowerCase())) return current
      return { ...current, skills: [...current.skills, skill] }
    })
  }

  async function reviewDescription(
    sectionType: ResumeDescriptionSection,
    itemId: string,
    title: string,
  ) {
    if (!aiPass.hasAccess) {
      router.push('/dashboard/saldo#paket-langkah-go')
      return
    }
    const item = descriptionItem(content, sectionType, itemId)
    if (!item || item.description.trim().length < 10) {
      showError(`Kolom deskripsi pada ${title} perlu diisi minimal 10 karakter sebelum meminta usulan AI.`)
      return
    }
    const operationKey = `${sectionType}:${itemId}`
    const customInstruction = customPrompts[operationKey]?.trim() || ''
    const sourceSnapshot = descriptionSnapshot(content, sectionType, itemId, customInstruction)

    setReviewingDescriptionKey(operationKey)
    setError(null)
    setMessage(null)
    try {
      const response = await fetch('/api/resumes/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId,
          content,
          idempotencyKey: crypto.randomUUID(),
          action: 'improve_description',
          sectionType,
          itemId,
          customInstruction: customInstruction || undefined,
        }),
      })
      const body = await response.json().catch(() => null)
      if (body?.pass) setAiPass(body.pass as ResumeAiPassSummary)
      if (!response.ok || !body?.review) throw new Error(body?.error ?? 'Usulan tulisan belum berhasil dibuat.')
      setDescriptionReview({ sectionType, itemId, title, review: body.review as ResumeDescriptionReview, originalDescription: item.description, sourceSnapshot })
      setEditedSuggestion((body.review as ResumeDescriptionReview).improvedDescription)
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Pemeriksaan deskripsi belum berhasil.')
    } finally {
      setReviewingDescriptionKey(null)
    }
  }

  function applyDescriptionReview() {
    if (!descriptionReview) return
    const { sectionType, itemId, originalDescription, sourceSnapshot } = descriptionReview
    const currentSnapshot = descriptionSnapshot(content, sectionType, itemId, customPrompts[`${sectionType}:${itemId}`]?.trim() || '')
    if (sourceSnapshot !== currentSnapshot) return
    const proposed = editedSuggestion.trim()
    if (!proposed || proposed === originalDescription.trim()) return
    if (sectionType === 'experience') updateExperience(itemId, { description: proposed })
    if (sectionType === 'education') updateEducation(itemId, { description: proposed })
    if (sectionType === 'organization') updateOrganization(itemId, { description: proposed })
    if (sectionType === 'project') updateProject(itemId, { description: proposed })
    setLastAppliedDescription({ sectionType, itemId, originalDescription, appliedDescription: proposed })
    setDescriptionReview(null)
    setMessage('Usulan diterapkan. Perubahan akan tersimpan otomatis.')
  }

  function undoDescriptionReview() {
    if (!lastAppliedDescription) return
    const { sectionType, itemId, originalDescription, appliedDescription } = lastAppliedDescription
    if (descriptionItem(content, sectionType, itemId)?.description !== appliedDescription) {
      setLastAppliedDescription(null)
      return
    }
    if (sectionType === 'experience') updateExperience(itemId, { description: originalDescription })
    if (sectionType === 'education') updateEducation(itemId, { description: originalDescription })
    if (sectionType === 'organization') updateOrganization(itemId, { description: originalDescription })
    if (sectionType === 'project') updateProject(itemId, { description: originalDescription })
    setLastAppliedDescription(null)
    setMessage('Tulisan asli dikembalikan dan akan tersimpan otomatis.')
  }

  function updateExperience(id: string, patch: Partial<ResumeExperience>) {
    setContent((current) => ({ ...current, experiences: current.experiences.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }

  function updateEducation(id: string, patch: Partial<ResumeEducation>) {
    setContent((current) => ({ ...current, education: current.education.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }

  function updateOrganization(id: string, patch: Partial<ResumeOrganization>) {
    setContent((current) => ({ ...current, organizations: current.organizations.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }

  function updateProject(id: string, patch: Partial<ResumeProject>) {
    setContent((current) => ({ ...current, projects: current.projects.map((item) => item.id === id ? { ...item, ...patch } : item) }))
  }

  return (
    <div className="mx-auto max-w-[1380px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => void leaveEditor()} disabled={saving} className="inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--hx-60728f)] hover:text-brand-700 disabled:opacity-50"><ArrowLeftIcon className="h-4 w-4" />Kembali ke CV Saya</button>
        <div className="flex items-center gap-3 text-xs text-[color:var(--hx-607ca7)]">
          {message && <span className="text-emerald-600">{message}</span>}
          {lastAppliedDescription && <button type="button" onClick={undoDescriptionReview} className="font-semibold text-brand-700 hover:underline">Urungkan perbaikan AI</button>}
          <span aria-live="polite" className={saveStatus === 'error' ? 'text-red-600' : undefined}>{saveStatusText}</span>
          <Button type="button" variant="outline" onClick={() => void saveDraft()} disabled={saving} className="rounded-xl"><SaveIcon className="h-4 w-4" />{saving ? 'Menyimpan...' : 'Simpan Draft'}</Button>
        </div>
      </div>

      <nav aria-label="Tahapan pembuatan CV" className="overflow-x-auto rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white px-4 py-4">
        <ol className="flex min-w-[520px] items-start justify-between gap-2">
          {steps.map((item, index) => {
            const number = index + 1
            const active = number === step
            const done = number < step
            return (
              <li key={item.label} className="flex min-w-[92px] flex-1 items-start last:flex-none">
                <div
                  aria-current={active ? 'step' : undefined}
                  className="flex min-w-[82px] flex-col items-center text-center"
                >
                  <span className={cn('flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold transition', active ? 'border-brand-600 bg-brand-600 text-white' : done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-[color:var(--hx-d6e1ef)] bg-[color:var(--hx-f7faff)] text-[color:var(--hx-647893)]')}>{done ? <CheckIcon className="h-4 w-4" /> : number}</span>
                  <span className={cn('mt-2 text-[11px] font-medium', active ? 'text-brand-700' : 'text-[color:var(--hx-647893)]')}>{item.label}</span>
                </div>
                {number < steps.length && <span className={cn('mt-[17px] h-px flex-1', done ? 'bg-emerald-400' : 'bg-[color:var(--hx-d7e2ef)]')} />}
              </li>
            )
          })}
        </ol>
      </nav>

          {error && (
            <div
              ref={errorBannerRef}
              role="alert"
              tabIndex={-1}
              className="mt-4 scroll-mt-24 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,.75fr)]">
        <main className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-5 shadow-[0_5px_24px_rgba(35,90,165,.05)] sm:p-7">
          {step === 1 && (
            <div>
              <Field label="Nama CV"><input className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="Contoh: CV Data Analyst" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Nama ini tampil di daftar CV Saya dan bisa diubah kapan saja.</span></Field>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[color:var(--hx-eaf2ff)] px-3 py-1.5 text-xs font-semibold text-brand-700"><SparklesIcon className="h-4 w-4" />CV Profesional dengan AI</p>
              <h1 className="mt-4 text-3xl font-extrabold text-[color:var(--hx-091b4a)]">Pilih Template CV</h1>
              <p className="mt-2 text-sm leading-6 text-[color:var(--hx-657795)]">Pilih gaya yang paling sesuai. Isi CV tidak akan hilang saat template diganti.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {templates.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    aria-pressed={templateKey === template.key}
                    onClick={() => setTemplateKey(template.key)}
                    className={cn(
                      'relative rounded-2xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200',
                      template.tone,
                      templateKey === template.key ? 'border-brand-600 ring-2 ring-brand-100' : '',
                    )}
                  >
                    {templateKey === template.key && <span className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white shadow-md"><CheckIcon className="h-4 w-4" /></span>}
                    <div className="pointer-events-none overflow-hidden rounded-xl bg-white">
                      <ResumePreview content={templateSampleContent} templateKey={template.key} thumbnail interactive={false} />
                    </div>
                    <h2 className="mt-3 font-bold text-[color:var(--hx-091b4a)]">{template.title}</h2>
                    <p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">{template.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <SectionHeader icon={TargetIcon} eyebrow="Langkah 2" title="Target Karier" description="Tentukan posisi tujuan agar AI dapat menyesuaikan ringkasan dan kata kunci CV." />
              <div className="mt-7 space-y-5">
                <Field label="Target Posisi yang Dilamar" required><input className={inputClass} maxLength={160} value={content.target.role} onChange={(event) => setContent({ ...content, target: { ...content.target, role: event.target.value } })} placeholder="Contoh: Public Relations Officer" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Isi nama posisinya saja (maksimal 160 karakter). Tempel uraian panjang pada Deskripsi Pekerjaan di bawah.</span></Field>
                <Field label="Level Karier" required><select className={inputClass} value={content.target.careerLevel} onChange={(event) => setContent({ ...content, target: { ...content.target, careerLevel: event.target.value } })}>{['Magang', 'Fresh Graduate', 'Junior', 'Mid-Level', 'Senior'].map((level) => <option key={level}>{level}</option>)}</select></Field>
                <Field label="Bahasa CV" required><select className={inputClass} value={content.language} onChange={(event) => setContent({ ...content, language: event.target.value as ResumeContent['language'] })}><option value="id">Bahasa Indonesia</option><option value="en">English</option></select><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-7184a1)]">Menentukan bahasa judul bagian, tanggal, jenjang pendidikan, dan saran AI. Isi bebas yang kamu tulis sendiri tetap seperti aslinya.</span></Field>
                <Field label="Deskripsi Pekerjaan (opsional)"><textarea className={inputClass} rows={6} maxLength={5000} value={content.target.jobDescription} onChange={(event) => setContent({ ...content, target: { ...content.target, jobDescription: event.target.value } })} placeholder="Tempel job description agar saran AI lebih relevan..." /></Field>
                <InfoBox icon={TargetIcon} title="Kenapa ini penting?">Target yang spesifik membantu AI memilih istilah dan fokus yang sesuai. Isi tetap hanya berdasarkan pengalamanmu.</InfoBox>
              </div>
            </div>
          )}

          {step === 3 && content.target.role.trim() && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f0f6ff)] px-4 py-3 text-sm">
              <p className="text-[color:var(--hx-344866)]"><span className="font-bold text-[color:var(--hx-091b4a)]">Target karier:</span> {content.target.role} · {content.target.careerLevel} · Bahasa: {content.language === 'en' ? 'English' : 'Indonesia'}</p>
              <button type="button" onClick={() => { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="text-xs font-bold text-brand-700 hover:underline">Ubah</button>
            </div>
          )}

          {step === 3 && (
            <div>
              <SectionHeader icon={UserRoundIcon} eyebrow="Langkah 3" title="Lengkapi Data CV" description="Isi seluruh bagian CV dalam satu halaman. Kamu dapat menyimpan draft kapan saja tanpa berpindah-pindah tahap." />
              <div className="mt-8 flex items-center gap-3 border-b border-[color:var(--hx-e3eaf4)] pb-3"><UserRoundIcon className="h-5 w-5 text-brand-600" /><h2 className="text-lg font-bold text-[color:var(--hx-091b4a)]">Data Diri</h2></div>
              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <Field label="Nama Lengkap" required><input className={`${inputClass} bg-[color:var(--hx-f7faff)] text-[color:var(--hx-405778)]`} value={content.personal.fullName} readOnly aria-describedby="resume-profile-name-help" /><span id="resume-profile-name-help" className="mt-1 block text-[11px] font-normal text-[color:var(--hx-607ca7)]">Nama mengikuti <Link href="/dashboard/profil" className="font-bold text-brand-700 hover:underline">Profil Saya</Link> agar konsisten di semua CV.</span></Field>
                <Field label="Email" required><input type="email" className={inputClass} value={content.personal.email} onChange={(event) => setContent({ ...content, personal: { ...content.personal, email: event.target.value } })} /></Field>
                <Field label="Nomor Telepon"><input className={inputClass} value={content.personal.phone} onChange={(event) => setContent({ ...content, personal: { ...content.personal, phone: event.target.value } })} placeholder="+62 812 3456 7890" /></Field>
                <Field label="Lokasi"><input className={inputClass} value={content.personal.location} onChange={(event) => setContent({ ...content, personal: { ...content.personal, location: event.target.value } })} placeholder="Jakarta, Indonesia" /></Field>
                <Field label="LinkedIn"><input className={inputClass} value={content.personal.linkedin} onChange={(event) => setContent({ ...content, personal: { ...content.personal, linkedin: event.target.value } })} placeholder="linkedin.com/in/nama" /></Field>
                <Field label="GitHub"><input className={inputClass} value={content.personal.github} onChange={(event) => setContent({ ...content, personal: { ...content.personal, github: event.target.value } })} placeholder="github.com/nama" /></Field>
                <Field label="Portfolio / Website"><input className={inputClass} value={content.personal.website} onChange={(event) => setContent({ ...content, personal: { ...content.personal, website: event.target.value } })} placeholder="portfolio.com" /></Field>
                <Field label="Format Tanggal pada CV"><select className={inputClass} value={content.dateFormat} onChange={(event) => setContent({ ...content, dateFormat: event.target.value as ResumeDateFormat })}>{dateFormatOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-607ca7)]">Format ini diterapkan pada pengalaman, pendidikan, dan sertifikasi.</span></Field>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-10 border-t border-[color:var(--hx-e3eaf4)] pt-8">
              <SectionHeader icon={BriefcaseBusinessIcon} eyebrow="Bagian 2" title="Pengalaman" description="Tulis pengalamanmu. Bantuan AI memakai target posisi, lowongan jika ada, dan bahasa CV yang kamu pilih." />
              <div className="mt-7 space-y-6">
                <Subsection title="Pengalaman Kerja & Magang" icon={BriefcaseBusinessIcon} onAdd={() => { const item = emptyExperience(); cardStartRef.current.set(`experience:${item.id}`, { item: null, format: content.experienceFormat }); setContent({ ...content, experiences: [...content.experiences, item] }) }}>
                {content.experiences.map((item, index) => (
                  <EntryCard key={item.id} title={`Pengalaman ${index + 1}`} summary={`Pengalaman ${index + 1} - ${item.company || 'Nama perusahaan'} - ${item.role || 'Posisi'}`} saveLabel="Simpan Pengalaman" collapsed={collapsedCards.has(`experience:${item.id}`)} saving={savingCardKey === `experience:${item.id}`} onEdit={() => editCard(`experience:${item.id}`, item)} onCancel={() => cancelCard(`experience:${item.id}`)} onSave={() => void saveCard(`experience:${item.id}`)} onDelete={() => setContent({ ...content, experiences: content.experiences.filter((row) => row.id !== item.id) })}>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <Field label="Posisi"><input className={inputClass} maxLength={160} value={item.role} onChange={(event) => updateExperience(item.id, { role: event.target.value })} /></Field>
                      <Field label="Perusahaan"><input className={inputClass} maxLength={160} value={item.company} onChange={(event) => updateExperience(item.id, { company: event.target.value })} /></Field>
                      <Field label="Jenis Pengalaman"><select className={inputClass} value={item.experienceType} onChange={(event) => updateExperience(item.id, { experienceType: event.target.value })}>{RESUME_EXPERIENCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select></Field>
                      <div className="grid grid-cols-2 gap-3"><Field label="Mulai"><FlexibleDateInput value={item.startDate} onChange={(next) => updateExperience(item.id, { startDate: next })} /></Field><Field label="Selesai"><FlexibleDateInput value={item.endDate} onChange={(next) => updateExperience(item.id, { endDate: next })} disabled={item.current} /></Field></div>
                    </div>
                    <label className="mt-3 flex items-center gap-2 text-xs text-[color:var(--hx-536785)]"><input type="checkbox" checked={item.current} onChange={(event) => updateExperience(item.id, { current: event.target.checked, endDate: event.target.checked ? '' : item.endDate })} />Masih bekerja di sini</label>
                    <DescriptionEditor
                      id={`experience-description-${item.id}`}
                      label="Deskripsi Pekerjaan"
                      format={content.experienceFormat}
                      formatScope="pengalaman"
                      onFormatChange={(next) => setContent({ ...content, experienceFormat: next })}
                      value={item.description}
                      onChange={(next) => updateExperience(item.id, { description: next })}
                      rows={5}
                      placeholder={content.experienceFormat === 'paragraph' ? 'Ceritakan pekerjaan, metode, dan hasil yang benar-benar terjadi.' : 'Satu pekerjaan atau hasil per baris.'}
                      hint={content.experienceFormat === 'paragraph' ? 'Paragraf akan tampil mengalir pada CV.' : 'Setiap baris tampil sebagai satu poin pada CV.'}
                      actions={<>
                        <DescriptionAiButton loading={reviewingDescriptionKey === `experience:${item.id}`} disabled={optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || item.description.trim().length < 10} hasAccess={aiPass.hasAccess} onClick={() => reviewDescription('experience', item.id, `Pengalaman ${index + 1}`)} />
                        <AdvancedPromptToggle open={Boolean(openPrompts[`experience:${item.id}`])} onToggle={() => togglePrompt(`experience:${item.id}`)} />
                      </>}
                      instruction={openPrompts[`experience:${item.id}`] && <CustomInstructionField value={customPrompts[`experience:${item.id}`] ?? ''} onChange={(next) => setCustomPrompt(`experience:${item.id}`, next)} />}
                    />
                  </EntryCard>
                ))}
                </Subsection>

                <Subsection title="Organisasi & Relawan" icon={UsersIcon} onAdd={() => { const item = emptyOrganization(); cardStartRef.current.set(`organization:${item.id}`, { item: null, format: content.organizationFormat }); setContent({ ...content, organizations: [...content.organizations, item] }) }}>
                  {content.organizations.map((item, index) => (
                    <EntryCard key={item.id} title={`Organisasi ${index + 1}`} summary={`Organisasi ${index + 1} - ${item.organization || 'Nama organisasi'} - ${item.role || 'Posisi'}`} saveLabel="Simpan Organisasi" collapsed={collapsedCards.has(`organization:${item.id}`)} saving={savingCardKey === `organization:${item.id}`} onEdit={() => editCard(`organization:${item.id}`, item)} onCancel={() => cancelCard(`organization:${item.id}`)} onSave={() => void saveCard(`organization:${item.id}`)} onDelete={() => setContent({ ...content, organizations: content.organizations.filter((row) => row.id !== item.id) })}>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <Field label="Nama Organisasi"><input className={inputClass} value={item.organization} onChange={(event) => updateOrganization(item.id, { organization: event.target.value })} placeholder="Nama organisasi atau komunitas" /></Field>
                        <Field label="Posisi / Peran"><input className={inputClass} maxLength={160} value={item.role} onChange={(event) => updateOrganization(item.id, { role: event.target.value })} placeholder="Ketua, Anggota, Relawan" /></Field>
                        <div className="grid grid-cols-2 gap-3 sm:col-span-2"><Field label="Mulai"><FlexibleDateInput value={item.startDate} onChange={(next) => updateOrganization(item.id, { startDate: next })} /></Field><Field label="Selesai"><FlexibleDateInput value={item.endDate} onChange={(next) => updateOrganization(item.id, { endDate: next })} disabled={item.current} /></Field></div>
                      </div>
                      <label className="mt-3 flex items-center gap-2 text-xs text-[color:var(--hx-536785)]"><input type="checkbox" checked={item.current} onChange={(event) => updateOrganization(item.id, { current: event.target.checked, endDate: event.target.checked ? '' : item.endDate })} />Masih aktif di sini</label>
                      <DescriptionEditor
                        id={`organization-description-${item.id}`}
                        label="Deskripsi Kegiatan"
                        format={content.organizationFormat}
                        formatScope="organisasi"
                        onFormatChange={(next) => setContent({ ...content, organizationFormat: next })}
                        value={item.description}
                        onChange={(next) => updateOrganization(item.id, { description: next })}
                        rows={4}
                        placeholder={content.organizationFormat === 'paragraph' ? 'Ceritakan peran, kegiatan, dan hasil organisasi.' : 'Satu kegiatan atau kontribusi per baris.'}
                        hint={content.organizationFormat === 'paragraph' ? 'Paragraf akan tampil mengalir pada CV.' : 'Setiap baris tampil sebagai satu poin pada CV.'}
                        actions={<>
                          <DescriptionAiButton loading={reviewingDescriptionKey === `organization:${item.id}`} disabled={optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || item.description.trim().length < 10} hasAccess={aiPass.hasAccess} onClick={() => reviewDescription('organization', item.id, item.organization || 'Organisasi')} />
                          <AdvancedPromptToggle open={Boolean(openPrompts[`organization:${item.id}`])} onToggle={() => togglePrompt(`organization:${item.id}`)} />
                        </>}
                        instruction={openPrompts[`organization:${item.id}`] && <CustomInstructionField value={customPrompts[`organization:${item.id}`] ?? ''} onChange={(next) => setCustomPrompt(`organization:${item.id}`, next)} />}
                      />
                    </EntryCard>
                  ))}
                </Subsection>

                <Subsection title="Proyek" icon={RocketIcon} onAdd={() => { const item = emptyProject(); cardStartRef.current.set(`project:${item.id}`, { item: null, format: content.projectFormat }); setContent({ ...content, projects: [...content.projects, item] }) }}>
                  {content.projects.map((item, index) => (
                    <EntryCard key={item.id} title={`Proyek ${index + 1}`} summary={`Proyek ${index + 1} - ${item.name || 'Nama proyek'} - ${item.role || 'Peran'}`} saveLabel="Simpan Proyek" collapsed={collapsedCards.has(`project:${item.id}`)} saving={savingCardKey === `project:${item.id}`} onEdit={() => editCard(`project:${item.id}`, item)} onCancel={() => cancelCard(`project:${item.id}`)} onSave={() => void saveCard(`project:${item.id}`)} onDelete={() => setContent({ ...content, projects: content.projects.filter((row) => row.id !== item.id) })}>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <Field label="Nama Proyek"><input className={inputClass} value={item.name} onChange={(event) => updateProject(item.id, { name: event.target.value })} placeholder="Nama proyek" /></Field>
                        <Field label="Peran"><input className={inputClass} value={item.role} onChange={(event) => updateProject(item.id, { role: event.target.value })} placeholder="Peran dalam proyek" /></Field>
                      </div>
                      <DescriptionEditor
                        id={`project-description-${item.id}`}
                        label="Deskripsi Proyek"
                        format={content.projectFormat}
                        formatScope="proyek"
                        onFormatChange={(next) => setContent({ ...content, projectFormat: next })}
                        value={item.description}
                        onChange={(next) => updateProject(item.id, { description: next })}
                        rows={4}
                        placeholder={content.projectFormat === 'paragraph' ? 'Jelaskan proyek, peranmu, teknologi, dan hasilnya.' : 'Satu kontribusi atau hasil per baris.'}
                        hint={content.projectFormat === 'paragraph' ? 'Paragraf akan tampil mengalir pada CV.' : 'Setiap baris tampil sebagai satu poin pada CV.'}
                        actions={<>
                          <DescriptionAiButton loading={reviewingDescriptionKey === `project:${item.id}`} disabled={optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || item.description.trim().length < 10} hasAccess={aiPass.hasAccess} onClick={() => reviewDescription('project', item.id, item.name || 'Proyek')} />
                          <AdvancedPromptToggle open={Boolean(openPrompts[`project:${item.id}`])} onToggle={() => togglePrompt(`project:${item.id}`)} />
                        </>}
                        instruction={openPrompts[`project:${item.id}`] && <CustomInstructionField value={customPrompts[`project:${item.id}`] ?? ''} onChange={(next) => setCustomPrompt(`project:${item.id}`, next)} />}
                      />
                    </EntryCard>
                  ))}
                </Subsection>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-10 border-t border-[color:var(--hx-e3eaf4)] pt-8">
              <SectionHeader icon={GraduationCapIcon} eyebrow="Bagian 3" title="Pendidikan" description="Masukkan pendidikan formal atau program utama yang relevan." />
              <div className="mt-7 space-y-4">
                {content.education.map((item, index) => (
                  <EntryCard key={item.id} title={`Pendidikan ${index + 1}`} summary={`Pendidikan ${index + 1} - ${item.institution || 'Institusi'} - ${item.field || item.degree || 'Program studi'}`} saveLabel="Simpan Pendidikan" collapsed={collapsedCards.has(`education:${item.id}`)} saving={savingCardKey === `education:${item.id}`} onEdit={() => editCard(`education:${item.id}`, item)} onCancel={() => cancelCard(`education:${item.id}`)} onSave={() => void saveCard(`education:${item.id}`)} onDelete={() => setContent({ ...content, education: content.education.filter((row) => row.id !== item.id) })}>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <Field label="Institusi"><input className={inputClass} value={item.institution} onChange={(event) => updateEducation(item.id, { institution: event.target.value })} /></Field>
                      <Field label="Jenjang"><select className={inputClass} value={item.degree} onChange={(event) => updateEducation(item.id, { degree: event.target.value })}><option value="">Pilih jenjang pendidikan</option>{item.degree && !educationLevels.some((level) => level.value === item.degree) && <option value={item.degree}>{item.degree}</option>}{educationLevels.map((level) => <option key={level.value} value={level.value}>{level.label}</option>)}</select></Field>
                      <Field label="Program Studi"><input className={inputClass} maxLength={160} value={item.field} onChange={(event) => updateEducation(item.id, { field: event.target.value })} /></Field>
                      <div className="grid grid-cols-2 gap-3"><Field label="Mulai"><FlexibleDateInput value={item.startYear} onChange={(next) => updateEducation(item.id, { startYear: next })} /></Field><Field label="Selesai"><FlexibleDateInput value={item.endYear} onChange={(next) => updateEducation(item.id, { endYear: next })} /></Field></div>
                    </div>
                    <DescriptionEditor
                      id={`education-description-${item.id}`}
                      label="Keterangan Pendidikan"
                      value={item.description}
                      onChange={(next) => updateEducation(item.id, { description: next })}
                      rows={3}
                      placeholder="IPK, kegiatan, atau mata kuliah yang relevan."
                      actions={<>
                        <DescriptionAiButton loading={reviewingDescriptionKey === `education:${item.id}`} disabled={optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || item.description.trim().length < 10} hasAccess={aiPass.hasAccess} onClick={() => reviewDescription('education', item.id, `Pendidikan ${index + 1}`)} />
                        <AdvancedPromptToggle open={Boolean(openPrompts[`education:${item.id}`])} onToggle={() => togglePrompt(`education:${item.id}`)} />
                      </>}
                      instruction={openPrompts[`education:${item.id}`] && <CustomInstructionField value={customPrompts[`education:${item.id}`] ?? ''} onChange={(next) => setCustomPrompt(`education:${item.id}`, next)} />}
                    />
                  </EntryCard>
                ))}
                <Button type="button" variant="outline" onClick={() => { const item = emptyEducation(); cardStartRef.current.set(`education:${item.id}`, { item: null }); setContent({ ...content, education: [...content.education, item] }) }} className="w-full rounded-xl border-dashed"><PlusIcon className="h-4 w-4" />Tambah Pendidikan</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-10 border-t border-[color:var(--hx-e3eaf4)] pt-8">
              <SectionHeader icon={WrenchIcon} eyebrow="Bagian 4" title="Skills & Sertifikasi" description="Lengkapi keterampilan, bahasa, dan sertifikasi yang relevan." />
              <div className="mt-7 space-y-6">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Skills" required htmlFor="resume-skills-input"><TagInput inputId="resume-skills-input" value={content.skills} onCommit={(skills) => setContent((current) => ({ ...current, skills }))} placeholder="Ketik skill lalu tekan Enter" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-607ca7)]">Tekan Enter atau koma untuk menambahkan skill.</span></Field>
                  <Field label="Bahasa" htmlFor="resume-languages-input"><TagInput inputId="resume-languages-input" value={content.languages} onCommit={(languages) => setContent((current) => ({ ...current, languages }))} placeholder="Ketik bahasa lalu tekan Enter" /><span className="mt-1 block text-[11px] font-normal text-[color:var(--hx-607ca7)]">Tekan Enter atau koma untuk menambahkan bahasa.</span></Field>
                </div>
                <div className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f8fbff)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[color:var(--hx-091b4a)]">Saran skill dari pengalamanmu</p>
                      <p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">AI membaca deskripsi yang kamu isi. Setiap saran menunjukkan kalimat asalnya dan baru masuk CV setelah kamu pilih.</p>
                    </div>
                    <Button type="button" variant="outline" onClick={() => void suggestSkills()} disabled={suggestingSkills || optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || !hasSkillSource} className="rounded-xl border-brand-200 text-brand-700">
                      {suggestingSkills ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <SparklesIcon className="h-4 w-4" />}
                      {suggestingSkills ? 'Mencari skill...' : skillSuggestions ? 'Perbarui saran' : 'Cari saran skill'}
                    </Button>
                  </div>
                  {!hasSkillSource && <p className="mt-2 text-xs text-amber-700">Tulis deskripsi pengalaman atau proyek lebih dulu.</p>}
                  {skillSuggestions && skillSuggestions.sourceKey !== skillSourceKey && <p className="mt-3 text-xs text-amber-700">Deskripsi CV berubah. Perbarui saran agar sesuai dengan isinya sekarang.</p>}
                  {skillSuggestions?.sourceKey === skillSourceKey && skillSuggestions.items.length === 0 && <p className="mt-3 text-xs text-[color:var(--hx-607ca7)]">Belum ada skill tambahan yang bisa didukung oleh deskripsi CV.</p>}
                  {skillSuggestions?.sourceKey === skillSourceKey && skillSuggestions.items.length > 0 && (
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {skillSuggestions.items.map((item) => {
                        const added = content.skills.some((skill) => skill.toLocaleLowerCase() === item.skill.toLocaleLowerCase())
                        return <li key={`${item.skill}:${item.sourceLabel}`} className="rounded-xl border border-[color:var(--hx-dce9fb)] bg-white p-3">
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-sm font-semibold text-[color:var(--hx-091b4a)]">{item.skill}</span>
                            <button type="button" onClick={() => addSuggestedSkill(item.skill)} disabled={added || content.skills.length >= 50} className="shrink-0 text-xs font-bold text-brand-700 disabled:text-emerald-700">{added ? 'Ditambahkan' : 'Tambahkan'}</button>
                          </div>
                          <p className="mt-2 text-[11px] font-medium text-[color:var(--hx-607ca7)]">Dari {item.sourceLabel}</p>
                          <p className="mt-1 text-xs leading-5 text-[color:var(--hx-536785)]">“{item.evidence}”</p>
                        </li>
                      })}
                    </ul>
                  )}
                </div>

                <Subsection title="Sertifikasi" icon={AwardIcon} onAdd={() => { const item = emptyCertification(); cardStartRef.current.set(`certification:${item.id}`, { item: null }); setContent({ ...content, certifications: [...content.certifications, item] }) }}>
                  {content.certifications.map((item, index) => (
                    <EntryCard key={item.id} title={`Sertifikasi ${index + 1}`} summary={`Sertifikasi ${index + 1} - ${item.name || 'Nama sertifikasi'} - ${item.issuer || 'Penerbit'}`} saveLabel="Simpan Sertifikasi" collapsed={collapsedCards.has(`certification:${item.id}`)} saving={savingCardKey === `certification:${item.id}`} onEdit={() => editCard(`certification:${item.id}`, item)} onCancel={() => cancelCard(`certification:${item.id}`)} onSave={() => void saveCard(`certification:${item.id}`)} onDelete={() => setContent({ ...content, certifications: content.certifications.filter((row) => row.id !== item.id) })}>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <Field label="Nama Sertifikasi" required><input className={inputClass} value={item.name} onChange={(event) => setContent({ ...content, certifications: content.certifications.map((row) => row.id === item.id ? { ...row, name: event.target.value } : row) })} placeholder="Contoh: Google Data Analytics" /></Field>
                        <Field label="Penerbit"><input className={inputClass} value={item.issuer} onChange={(event) => setContent({ ...content, certifications: content.certifications.map((row) => row.id === item.id ? { ...row, issuer: event.target.value } : row) })} placeholder="Contoh: Coursera" /></Field>
                        <Field label="Tanggal Terbit"><FlexibleDateInput value={item.year} onChange={(next) => setContent({ ...content, certifications: content.certifications.map((row) => row.id === item.id ? { ...row, year: next } : row) })} /></Field>
                      </div>
                    </EntryCard>
                  ))}
                </Subsection>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-10 border-t border-[color:var(--hx-e3eaf4)] pt-8">
              <SectionHeader icon={FileTextIcon} eyebrow="Bagian 5" title="Tentang Saya" description="Tulis ringkasan singkat, lalu gunakan AI untuk merapikan bahasanya. Pengalaman yang kamu isi di atas menjadi bahan ringkasannya." />
              <div className="mt-7">
                <Field label="Ringkasan Profil"><textarea className={inputClass} rows={10} maxLength={3000} value={content.summary} onChange={(event) => setContent({ ...content, summary: event.target.value })} placeholder="Ceritakan latar belakang, kekuatan utama, dan arah kariermu..." /></Field>
                <div className="mt-3 rounded-xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f8fbff)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[color:var(--hx-607ca7)]">AI tidak akan menambahkan pengalaman, angka, atau pencapaian yang tidak kamu tulis.</p>
                      {aiPass.hasAccess ? (
                        <p className="mt-1 text-xs font-semibold text-emerald-700">
                          Langkah Go aktif · {aiPass.mode === 'limited' ? `Mode terbatas: ${aiPass.remainingToday} dari ${aiPass.limitedDailyLimit} proses tersisa hari ini` : `Mode normal: ${aiPass.remainingGenerations} dari ${aiPass.maxGenerations} proses tersisa`}
                          {aiPass.validUntil ? ` · hingga ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(aiPass.validUntil))}` : ''}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs font-semibold text-brand-700">
                          Aktifkan Langkah Go {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(optimizationPrice)} · {aiPassDurationDays} hari · AI Builder fair-use{aiPassBonusCredits > 0 ? ` + ${aiPassBonusCredits} Kredit` : ''}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">{aiPass.mode === 'limited' ? `Setelah ${aiPass.maxGenerations} proses mode normal, AI tetap aktif maksimal ${aiPass.limitedDailyLimit} proses berhasil per hari sampai paket berakhir.` : `Batas normal ${aiPass.dailyLimit}/hari. Setelah ${aiPass.maxGenerations} proses, AI tetap aktif maksimal ${aiPass.limitedDailyLimit}/hari.`} Kegagalan tidak dihitung.</p>
                      {!aiPass.hasAccess && aiPass.status !== 'suspended' && <Link href="/dashboard/saldo#paket-langkah-go" className="mt-1 inline-block text-xs font-semibold text-brand-700 hover:underline">Lihat paket dan aktifkan Langkah Go</Link>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={optimizeWithAI}
                        disabled={optimizing || Boolean(reviewingDescriptionKey) || aiQuotaUnavailable || content.experiences.length === 0}
                        title={content.experiences.length === 0 ? 'Isi pengalaman kerja dulu agar AI bisa membuat ringkasan yang akurat.' : undefined}
                        className="rounded-xl border-brand-200 text-brand-700"
                      >
                        <WandSparklesIcon className="h-4 w-4" />
                        {optimizing
                          ? 'Mengoptimalkan...'
                          : aiPass.status === 'suspended'
                            ? 'Akses Ditangguhkan'
                            : aiPass.hasAccess && aiPass.remainingToday <= 0
                              ? 'Batas Harian Tercapai'
                              : aiPass.hasAccess
                                ? 'Optimalkan dengan AI'
                                : 'Lihat Paket Langkah Go'}
                      </Button>
                      <AdvancedPromptToggle open={Boolean(openPrompts['summary'])} onToggle={() => togglePrompt('summary')} />
                    </div>
                  </div>
                  {content.experiences.length === 0 && (
                    <p className="mt-2 text-[11px] font-semibold text-amber-700">Isi pengalaman kerja dulu agar AI bisa membuat ringkasan yang akurat.</p>
                  )}
                </div>
                {openPrompts['summary'] && <CustomInstructionField value={customPrompts['summary'] ?? ''} onChange={(next) => setCustomPrompt('summary', next)} />}
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <SectionHeader icon={DownloadIcon} eyebrow="Langkah 4" title="Preview CV" description="Periksa isi, bahasa, dan tampilan sebelum menyimpan sebagai PDF." />
              <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_220px]">
                <Field label="Nama Draft"><input className={inputClass} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
                <Field label="Template"><select className={inputClass} value={templateKey} onChange={(event) => setTemplateKey(event.target.value as ResumeTemplateKey)}>{templates.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}</select></Field>
              </div>
              {(() => {
                const targetLanguage: ResumeLanguage = content.language === 'id' ? 'en' : 'id'
                const targetLabel = targetLanguage === 'en' ? 'Bahasa Inggris (EN)' : 'Bahasa Indonesia (ID)'
                const targetShort = targetLanguage === 'en' ? 'Inggris' : 'Indonesia'
                const isBusy = translatingMode !== null
                return (
                  <section className="mt-5 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 sm:p-5" aria-labelledby="resume-language-panel-title">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="icon-tile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-600">
                          <LanguagesIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 id="resume-language-panel-title" className="font-bold text-[color:var(--hx-091b4a)]">Bahasa CV &amp; Terjemahan Otomatis</h3>
                          <p className="mt-0.5 text-xs leading-5 text-[color:var(--hx-607ca7)]">Ganti label template secara instan, atau terjemahkan seluruh isi CV dengan AI ke {targetLabel}.</p>
                        </div>
                      </div>
                      <div className="inline-flex rounded-xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f4f8ff)] p-1" role="group" aria-label="Label bahasa template CV">
                        {([
                          { value: 'id' as const, label: 'Indonesia (ID)' },
                          { value: 'en' as const, label: 'English (EN)' },
                        ]).map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            disabled={isBusy}
                            onClick={() => setContent((current) => ({ ...current, language: option.value }))}
                            className={cn(
                              'rounded-lg px-3 py-1.5 text-xs font-bold transition',
                              content.language === option.value
                                ? 'bg-brand-600 text-white shadow-2xs'
                                : 'text-[color:var(--hx-4b6285)] hover:text-[color:var(--hx-091b4a)]',
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-f7faff)] p-3.5">
                      <p className="text-xs leading-5 text-[color:var(--hx-405778)]">
                        Ingin versi <strong className="text-[color:var(--hx-091b4a)]">{targetLabel}</strong> secara utuh? AI menerjemahkan ringkasan, pengalaman, proyek, organisasi, dan pendidikan sambil mempertahankan nama perusahaan, tanggal, angka, dan istilah teknis.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2.5">
                        <Button
                          type="button"
                          onClick={() => void translateResume('replace', targetLanguage)}
                          disabled={isBusy || aiQuotaUnavailable}
                          className="rounded-xl bg-brand-600 px-4 text-xs font-bold hover:bg-brand-700"
                        >
                          {translatingMode === 'replace'
                            ? <LoaderCircleIcon className="h-4 w-4 animate-spin" />
                            : <SparklesIcon className="h-4 w-4" />}
                          {translatingMode === 'replace'
                            ? `Menerjemahkan ke ${targetShort}...`
                            : `Terjemahkan di CV ini (${targetLanguage.toUpperCase()})`}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void translateResume('copy', targetLanguage)}
                          disabled={isBusy || aiQuotaUnavailable}
                          className="rounded-xl border-[color:var(--hx-c7daf5)] bg-white px-4 text-xs font-bold text-brand-700 hover:bg-blue-50"
                        >
                          {translatingMode === 'copy'
                            ? <LoaderCircleIcon className="h-4 w-4 animate-spin" />
                            : <CopyPlusIcon className="h-4 w-4" />}
                          {translatingMode === 'copy'
                            ? 'Membuat salinan...'
                            : `Buat Salinan Versi ${targetShort}`}
                        </Button>
                        {previousBeforeTranslate && (
                          <button
                            type="button"
                            onClick={undoTranslate}
                            disabled={isBusy}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[color:var(--hx-536785)] hover:bg-white hover:text-[color:var(--hx-091b4a)]"
                          >
                            <RotateCcwIcon className="h-3.5 w-3.5" />
                            Urungkan terjemahan
                          </button>
                        )}
                      </div>
                      {!aiPass.hasAccess && aiPass.status !== 'suspended' && (
                        <p className="mt-2.5 text-[11px] text-[color:var(--hx-607ca7)]">
                          Terjemahan otomatis memakai fitur AI Builder (Langkah Go). Ganti label template di kanan atas tetap gratis tanpa AI.
                        </p>
                      )}
                    </div>
                  </section>
                )
              })()}
              <section className="mt-5 rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4 sm:p-5" aria-labelledby="resume-section-order-title">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 id="resume-section-order-title" className="font-bold text-[color:var(--hx-091b4a)]">Urutan bagian CV</h3>
                    <p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">Atur yang paling relevan ke atas. Bagian yang belum diisi tidak muncul di PDF.</p>
                  </div>
                  <button type="button" onClick={() => setContent((current) => ({ ...current, sectionOrder: undefined }))} disabled={!content.sectionOrder} className="text-xs font-semibold text-brand-700 hover:underline disabled:cursor-default disabled:text-slate-400">Gunakan urutan bawaan</button>
                </div>
                <ol className="mt-4 grid gap-2">
                  {sectionOrder.map((key, index) => (
                    <li key={key} className="flex items-center gap-3 rounded-xl border border-[color:var(--hx-e3eaf4)] bg-[color:var(--hx-fafcff)] px-3 py-2.5">
                      <span className="w-6 shrink-0 text-xs font-bold text-[color:var(--hx-7290bd)]">{String(index + 1).padStart(2, '0')}</span>
                      <span className="min-w-0 flex-1 text-sm font-semibold text-[color:var(--hx-19345d)]">{RESUME_SECTION_NAMES[key]} {!sectionHasContent[key] && <span className="ml-1 font-normal text-[color:var(--hx-8b9ab1)]">(belum diisi)</span>}</span>
                      <button type="button" aria-label={`Naikkan ${RESUME_SECTION_NAMES[key]}`} disabled={index === 0} onClick={() => setContent((current) => ({ ...current, sectionOrder: moveResumeSection(getResumeSectionOrder(current), key, -1) }))} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[color:var(--hx-dce9fb)] text-brand-700 hover:bg-[color:var(--hx-edf3fb)] disabled:cursor-not-allowed disabled:opacity-35"><ArrowUpIcon className="h-4 w-4" /></button>
                      <button type="button" aria-label={`Turunkan ${RESUME_SECTION_NAMES[key]}`} disabled={index === sectionOrder.length - 1} onClick={() => setContent((current) => ({ ...current, sectionOrder: moveResumeSection(getResumeSectionOrder(current), key, 1) }))} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[color:var(--hx-dce9fb)] text-brand-700 hover:bg-[color:var(--hx-edf3fb)] disabled:cursor-not-allowed disabled:opacity-35"><ArrowDownIcon className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ol>
              </section>
              <div className="mt-6 rounded-2xl bg-[color:var(--hx-edf3fb)] p-3 sm:p-6"><ResumePreview content={content} templateKey={templateKey} /></div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <Button type="button" variant="outline" onClick={goBack} disabled={saving} className="rounded-xl"><ArrowLeftIcon className="h-4 w-4" />Kembali</Button>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <span aria-live="polite" className={cn('text-xs', saveStatus === 'error' ? 'text-red-600' : 'text-[color:var(--hx-607ca7)]')}>{saveStatusText}</span>
                  <Button type="button" variant="outline" onClick={() => void saveDraft()} disabled={saving} className="rounded-xl"><SaveIcon className="h-4 w-4" />Simpan Draft</Button>
                  <Button type="button" onClick={() => window.print()} className="rounded-xl"><DownloadIcon className="h-4 w-4" />Cetak / Simpan PDF</Button>
                </div>
              </div>
            </div>
          )}

          {step < 4 && (
            <div className="mt-8 flex items-center justify-between border-t border-[color:var(--hx-e3eaf4)] pt-5">
              <Button type="button" variant="outline" onClick={goBack} disabled={saving} className="rounded-xl"><ArrowLeftIcon className="h-4 w-4" />{step === 1 ? 'Kembali ke CV Saya' : 'Kembali'}</Button>
              <Button type="button" onClick={goNext} disabled={saving} className="rounded-xl bg-brand-600 hover:bg-brand-700">{saving ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : null}{step === 3 ? 'Lihat Preview' : 'Lanjut'}<ArrowRightIcon className="h-4 w-4" /></Button>
            </div>
          )}
        </main>

        <aside className="space-y-4 xl:sticky xl:top-[90px]">
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4">
            <div className="flex items-center justify-between"><div><h2 className="flex items-center gap-2 font-bold text-[color:var(--hx-091b4a)]"><span className="icon-tile flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-brand-600"><LayoutTemplateIcon className="icon-art h-4 w-4" /></span>Progres CV</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">{completion}% data utama terisi</p></div><span className="text-2xl font-extrabold text-brand-700">{completion}%</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[color:var(--hx-eaf0f7)]"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${completion}%` }} /></div>
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-[color:var(--hx-edf3fb)] p-3">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><EyeIcon className="h-4 w-4 text-brand-600" />{step === 1 ? 'Contoh Preview' : 'Live Preview'}</h2>
                {step === 1 && <p className="mt-1 text-[10px] text-[color:var(--hx-607ca7)]">Data contoh tidak disimpan ke draft.</p>}
              </div>
              <button type="button" onClick={() => setPreviewOpen(true)} className="shrink-0 text-xs font-semibold text-brand-700 hover:underline">Lihat Preview</button>
            </div>
            <ResumePreview content={previewContent} templateKey={templateKey} compact interactive={step !== 1} />
          </section>
          <section className="rounded-2xl border border-[color:var(--hx-dce9fb)] bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[color:var(--hx-091b4a)]"><SparklesIcon className="h-4 w-4 text-brand-600" />Tips pengisian</h2>
            <p className="mt-2 text-xs leading-5 text-[color:var(--hx-607ca7)]">Gunakan kalimat singkat, hasil yang terukur, dan hanya informasi yang dapat kamu pertanggungjawabkan.</p>
          </section>
        </aside>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[color:var(--hx-scrim-102451)]/55 p-4 backdrop-blur-sm sm:p-8" role="dialog" aria-modal="true" aria-labelledby="preview-dialog-title">
          <button type="button" className="fixed inset-0" onClick={() => setPreviewOpen(false)} aria-label="Tutup preview" />
          <section className="relative z-10 w-full max-w-[920px] rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-[color:var(--hx-e3eaf4)] pb-4">
              <div><h2 id="preview-dialog-title" className="text-lg font-bold text-[color:var(--hx-091b4a)]">Preview CV</h2><p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">Tampilan ini sama dengan hasil akhir CV.</p></div>
              <button type="button" onClick={() => setPreviewOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--hx-dce9fb)] text-[color:var(--hx-60728f)] hover:bg-[color:var(--hx-f2f6fc)]" aria-label="Tutup preview"><XIcon className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl bg-[color:var(--hx-edf3fb)] p-3 sm:p-5">
              <ResumePreview content={previewContent} templateKey={templateKey} interactive={step !== 1} />
            </div>
          </section>
        </div>
      )}

      {descriptionReview && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[color:var(--hx-scrim-102451)]/55 p-4 backdrop-blur-sm sm:p-8" role="dialog" aria-modal="true" aria-labelledby="ai-review-dialog-title">
          <button type="button" className="fixed inset-0" onClick={() => setDescriptionReview(null)} aria-label="Tutup hasil pemeriksaan AI" />
          <section className="relative z-10 w-full max-w-[760px] rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-[color:var(--hx-e3eaf4)] pb-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-600"><WandSparklesIcon className="h-4 w-4" />Asisten penulisan CV</p>
                <h2 id="ai-review-dialog-title" className="mt-2 text-xl font-extrabold text-[color:var(--hx-091b4a)]">Usulan untuk {descriptionReview.title}</h2>
                <p className="mt-1 text-xs leading-5 text-[color:var(--hx-607ca7)]">Disesuaikan dengan target {content.target.role}, {content.language === 'en' ? 'English' : 'Bahasa Indonesia'}{content.target.jobDescription.trim() ? ', dan deskripsi lowongan' : ''}. Periksa kembali sebelum menerapkan.</p>
              </div>
              <button type="button" onClick={() => setDescriptionReview(null)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[color:var(--hx-dce9fb)] text-[color:var(--hx-60728f)] hover:bg-[color:var(--hx-f2f6fc)]" aria-label="Tutup"><XIcon className="h-5 w-5" /></button>
            </div>

            <div className="mt-5 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
              <h3 className="text-sm font-bold text-[color:var(--hx-091b4a)]">Penilaian singkat</h3>
              <p className="mt-1 text-sm leading-6 text-[color:var(--hx-536785)]">{descriptionReview.review.qualitySummary}</p>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <ReviewList title="Yang sudah kuat" items={descriptionReview.review.strengths} tone="emerald" emptyText="Belum ada kekuatan spesifik yang terdeteksi." />
              <ReviewList title="Yang perlu diperbaiki" items={descriptionReview.review.suggestions} tone="amber" emptyText="Tidak ada saran tambahan." />
            </div>

            {descriptionReview.review.questions.length > 0 && (
              <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
                <h3 className="text-sm font-bold text-violet-900">Data yang sebaiknya kamu tambahkan</h3>
                <p className="mt-1 text-xs leading-5 text-violet-700">Tambahkan hanya data yang benar-benar kamu ketahui—misalnya dampak, ruang lingkup, alat, atau hasil pekerjaan.</p>
                <ul className="mt-3 space-y-2 text-sm text-violet-900">
                  {descriptionReview.review.questions.map((question) => <li key={question} className="flex gap-2"><span className="font-bold">?</span><span>{question}</span></li>)}
                </ul>
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-sm font-bold text-[color:var(--hx-091b4a)]">Tulisan saat ini</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl bg-[color:var(--hx-f5f8fd)] p-3 text-sm leading-6 text-[color:var(--hx-536785)]">{descriptionReview.originalDescription}</p>
              </div>
              <div>
                <label className="text-sm font-bold text-[color:var(--hx-091b4a)]" htmlFor="ai-improved-description">Usulan tulisan (boleh disunting)</label>
                <textarea id="ai-improved-description" rows={7} maxLength={descriptionReview.sectionType === 'experience' ? 3000 : 2000} className={`${inputClass} mt-1 leading-6`} value={editedSuggestion} onChange={(event) => setEditedSuggestion(event.target.value)} />
                <p className="mt-1 text-[11px] text-[color:var(--hx-607ca7)]">Tulisan asli tetap aman sampai kamu memilih Terapkan. Setelah diterapkan, perubahan tersimpan otomatis dan bisa diurungkan.</p>
              </div>
            </div>

            {reviewStale && <p role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">Data CV atau target berubah sejak usulan dibuat. Tutup jendela ini lalu buat usulan baru.</p>}

            <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-[color:var(--hx-e3eaf4)] pt-4">
              <Button type="button" variant="outline" onClick={() => setDescriptionReview(null)} className="rounded-xl">Nanti Saja</Button>
              <Button type="button" onClick={applyDescriptionReview} disabled={reviewStale || !editedSuggestion.trim() || editedSuggestion.trim() === descriptionReview.originalDescription.trim() || editedSuggestion.length > (descriptionReview.sectionType === 'experience' ? 3000 : 2000)} className="rounded-xl bg-brand-600 hover:bg-brand-700"><CheckIcon className="h-4 w-4" />Terapkan ke Deskripsi</Button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function ReviewList({ title, items, tone, emptyText }: {
  title: string
  items: string[]
  tone: 'emerald' | 'amber'
  emptyText: string
}) {
  return (
    <div className={cn('rounded-xl border p-4', tone === 'emerald' ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60')}>
      <h3 className={cn('text-sm font-bold', tone === 'emerald' ? 'text-emerald-900' : 'text-amber-900')}>{title}</h3>
      {items.length > 0 ? (
        <ul className={cn('mt-3 space-y-2 text-sm', tone === 'emerald' ? 'text-emerald-900' : 'text-amber-900')}>
          {items.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true">•</span><span>{item}</span></li>)}
        </ul>
      ) : <p className="mt-2 text-xs text-[color:var(--hx-607ca7)]">{emptyText}</p>}
    </div>
  )
}

function SectionHeader({ icon: Icon, eyebrow, title, description }: { icon: React.ComponentType<{ className?: string }>; eyebrow: string; title: string; description: string }) {
  return <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-600"><Icon className="h-4 w-4" />{eyebrow}</p><h1 className="mt-3 text-3xl font-extrabold text-[color:var(--hx-091b4a)]">{title}</h1><span className="mt-2 block h-1 w-20 rounded-full bg-blue-400" /><p className="mt-3 text-sm leading-6 text-[color:var(--hx-607ca7)]">{description}</p></div>
}

function InfoBox({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4"><span className="icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Icon className="icon-art h-5 w-5" /></span><div><h2 className="text-sm font-bold text-[color:var(--hx-091b4a)]">{title}</h2><p className="mt-1 text-xs leading-5 text-[color:var(--hx-647893)]">{children}</p></div></div>
}

function Subsection({ title, icon: Icon, onAdd, children }: { title: string; icon: React.ComponentType<{ className?: string }>; onAdd: () => void; children: React.ReactNode }) {
  return <section><div className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold text-[color:var(--hx-091b4a)]"><Icon className="h-5 w-5 text-brand-600" />{title}</h2><button type="button" onClick={onAdd} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"><PlusIcon className="h-4 w-4" />Tambah</button></div><div className="mt-3 space-y-3">{children}</div></section>
}

