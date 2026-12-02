'use client'

import Link from 'next/link'
import * as React from 'react'
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FlameIcon,
  LoaderCircleIcon,
  MinusIcon,
  PauseIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SkipForwardIcon,
  StarIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'

import { buttonVariants } from '@/components/ui'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BriefcaseBusinessIcon,
  CalendarClockIcon,
  Clock3Icon,
  CompassIcon,
  FileTextIcon,
  GraduationCapIcon,
  SparklesIcon,
  StickyNoteIcon,
} from '@/components/ui/theme-icons'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import type { StreakSummary } from '../lib/streak'
import type { FeatureTargetAction, FocusFeatureCatalog, TodoItem } from '../schemas/todo.schema'

export interface FocusOverviewResponse {
  todayKey: string
  progress: { completed: number; total: number; percent: number }
  streak: StreakSummary
  focusItems: TodoItem[]
  remainingFocusCount: number
  extraAvailable: boolean
  cvReadinessItems?: TodoItem[]
  recentDoneCvReadiness?: TodoItem[]
  manualItems: TodoItem[]
  recentDoneManual: TodoItem[]
  featureCatalog?: FocusFeatureCatalog
}

const sourceBadgeMeta: Record<TodoItem['source'], { label: string; className: string }> = {
  learning: {
    label: 'Kelas Mandiri',
    className: 'border border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  analysis: {
    label: 'Analisis CV',
    className: 'border border-brand-200 bg-brand-50 text-brand-800',
  },
  resume: {
    label: 'CV Builder',
    className: 'border border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  tryout: {
    label: 'Tryout SKD',
    className: 'border border-amber-200 bg-amber-50 text-amber-800',
  },
  application: {
    label: 'Lamaran',
    className: 'border border-sky-200 bg-sky-50 text-sky-800',
  },
  manual: {
    label: 'Catatan pribadi',
    className: 'border border-slate-200 bg-slate-100 text-slate-700',
  },
}

const streakPillMeta: Record<
  StreakSummary['state'],
  { container: string; iconClass: string; badgeText: string; isPause?: boolean }
> = {
  safe: {
    container: 'border-brand-200 bg-brand-50 text-brand-800',
    iconClass: 'text-brand-600',
    badgeText: 'Aktif hari ini',
  },
  at_risk: {
    container: 'border-amber-200 bg-amber-50 text-amber-800',
    iconClass: 'text-amber-600',
    badgeText: 'Perlu 1 aksi hari ini',
  },
  grace_used: {
    container: 'border-line bg-surface text-heading',
    iconClass: 'text-brand-600',
    badgeText: 'Jeda mingguan terpakai',
    isPause: true,
  },
  starter: {
    container: 'border-line bg-page text-body',
    iconClass: 'text-muted',
    badgeText: 'Siap dimulai',
  },
}

function wibTodayFallback(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function daysUntil(dueAt: string, today: string) {
  return Math.ceil(
    (new Date(`${dueAt}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000,
  )
}

function dueLabel(dueAt: string, today: string) {
  const days = daysUntil(dueAt, today)
  if (days < 0) return `Terlambat ${Math.abs(days)} hari`
  if (days === 0) return 'Hari ini'
  if (days === 1) return 'Besok'
  return `${days} hari lagi`
}

function dueClass(dueAt: string, today: string) {
  const days = daysUntil(dueAt, today)
  if (days < 0) return 'border border-red-200 bg-red-50 text-red-700'
  if (days <= 1) return 'border border-amber-200 bg-amber-50 text-amber-800'
  return 'border border-slate-200 bg-slate-100 text-slate-700'
}

function formatDate(dueAt: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
    new Date(`${dueAt}T00:00:00`),
  )
}

function metaString(meta: Record<string, unknown> | null, key: string): string | null {
  const value = meta?.[key]
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function metaNumber(meta: Record<string, unknown> | null, key: string): number | null {
  const value = meta?.[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function metaBoolean(meta: Record<string, unknown> | null, key: string): boolean {
  return meta?.[key] === true
}

function ProgressRing({ percent, allDone }: { percent: number; allDone: boolean }) {
  const size = 44
  const stroke = 4.5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, percent))
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`transition-all duration-500 ${allDone ? 'stroke-emerald-500' : 'stroke-brand-600'}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11px] font-extrabold tabular-nums leading-none text-heading">{clamped}%</span>
      </div>
    </div>
  )
}

export function TodoCard({ initialOverview }: { initialOverview?: FocusOverviewResponse } = {}) {
  const [overview, setOverview] = React.useState<FocusOverviewResponse | null>(initialOverview ?? null)
  const [loading, setLoading] = React.useState(!initialOverview)
  const [error, setError] = React.useState<string | null>(null)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [pickingExtra, setPickingExtra] = React.useState(false)

  // Quick-add tab & status
  type QuickAddTab = 'learning' | 'tryout' | 'cv' | 'application' | 'manual'
  const [activeQuickTab, setActiveQuickTab] = React.useState<QuickAddTab | null>(null)
  const [addingFeatureKey, setAddingFeatureKey] = React.useState<string | null>(null)
  const [quickNotice, setQuickNotice] = React.useState<string | null>(null)

  // Form catatan pribadi
  const [noteTitle, setNoteTitle] = React.useState('')
  const [noteDueDate, setNoteDueDate] = React.useState('')
  const [noteDueOpen, setNoteDueOpen] = React.useState(false)
  const [notePriority, setNotePriority] = React.useState(false)
  const [addingNote, setAddingNote] = React.useState(false)

  // Edit & hapus catatan pribadi
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editDraft, setEditDraft] = React.useState<{
    title: string
    dueDate: string
    priority: boolean
  } | null>(null)
  const [pendingDelete, setPendingDelete] = React.useState<TodoItem | null>(null)
  const [showHistory, setShowHistory] = React.useState(false)

  // Toast "Urungkan" 4 detik untuk checklist catatan pribadi optimistis
  const [undoToast, setUndoToast] = React.useState<{ id: string; title: string } | null>(null)
  const undoTimerRef = React.useRef<number | null>(null)

  const clearUndoTimer = React.useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current)
      undoTimerRef.current = null
    }
  }, [])

  React.useEffect(() => {
    return () => clearUndoTimer()
  }, [clearUndoTimer])

  const load = React.useCallback(async () => {
    try {
      const response = await fetch('/api/todos')
      const body = await response.json().catch(() => null)
      if (!response.ok || !body) {
        throw new Error(body?.error ?? 'Ringkasan fokus belum dapat dimuat.')
      }

      const today = typeof body.todayKey === 'string' ? body.todayKey : wibTodayFallback()
      setOverview({
        todayKey: today,
        progress: body.progress ?? { completed: 0, total: 0, percent: 0 },
        streak: body.streak ?? {
          days: 0,
          state: 'starter',
          todayActive: false,
          graceUsedRecently: false,
          message: 'Mulai langkah hari ini — selesaikan 1 aktivitas nyata',
          weekDays: [],
          activeDaysLast7: 0,
          activeDaysThisMonth: 0,
        },
        focusItems: Array.isArray(body.focusItems) ? body.focusItems : [],
        remainingFocusCount: typeof body.remainingFocusCount === 'number' ? body.remainingFocusCount : 0,
        extraAvailable: Boolean(body.extraAvailable),
        cvReadinessItems: Array.isArray(body.cvReadinessItems) ? body.cvReadinessItems : [],
        recentDoneCvReadiness: Array.isArray(body.recentDoneCvReadiness) ? body.recentDoneCvReadiness : [],
        manualItems: Array.isArray(body.manualItems) ? body.manualItems : [],
        recentDoneManual: Array.isArray(body.recentDoneManual) ? body.recentDoneManual : [],
        featureCatalog: body.featureCatalog ?? undefined,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ringkasan fokus belum dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (initialOverview) {
      setOverview(initialOverview)
      setLoading(false)
      return
    }
    void load()
  }, [initialOverview, load])

  async function skipFocusItem(item: TodoItem) {
    if (busyId || pickingExtra) return
    setBusyId(item.id)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${item.id}/skip`, { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Tugas belum berhasil dilewati.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tugas belum berhasil dilewati.')
    } finally {
      setBusyId(null)
    }
  }

  async function dismissFocusItem(item: TodoItem) {
    if (busyId || pickingExtra) return
    setBusyId(item.id)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${item.id}/dismiss`, { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Tugas belum berhasil ditutup.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tugas belum berhasil ditutup.')
    } finally {
      setBusyId(null)
    }
  }

  async function handlePickExtra() {
    if (pickingExtra || busyId) return
    setPickingExtra(true)
    setError(null)
    try {
      const response = await fetch('/api/todos/extra', { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Belum ada tugas fokus tambahan saat ini.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tugas tambahan belum berhasil diambil.')
    } finally {
      setPickingExtra(false)
    }
  }

  async function completeCvReadinessOptimistic(item: TodoItem) {
    if (busyId) return
    setError(null)

    const previous = overview
    setOverview((current) => {
      if (!current) return current
      const nextCv = (current.cvReadinessItems ?? []).filter((row) => row.id !== item.id)
      const doneRow: TodoItem = {
        ...item,
        status: 'done',
        doneAt: new Date().toISOString(),
      }
      return {
        ...current,
        cvReadinessItems: nextCv,
        recentDoneCvReadiness: [doneRow, ...(current.recentDoneCvReadiness ?? [])].slice(0, 10),
      }
    })

    clearUndoTimer()
    setUndoToast({ id: item.id, title: item.title })
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null)
      undoTimerRef.current = null
    }, 4000)

    try {
      const response = await fetch(`/api/todos/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: true }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Item kesiapan CV belum berhasil diperbarui.')
    } catch (cause) {
      clearUndoTimer()
      setUndoToast(null)
      if (previous) setOverview(previous)
      setError(cause instanceof Error ? cause.message : 'Item kesiapan CV belum berhasil diperbarui.')
    }
  }

  async function dismissCvReadinessItem(item: TodoItem) {
    if (busyId) return
    setBusyId(item.id)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${item.id}/dismiss`, { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Item belum berhasil disembunyikan.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Item belum berhasil disembunyikan.')
    } finally {
      setBusyId(null)
    }
  }

  async function completeManualOptimistic(item: TodoItem) {
    if (busyId) return
    setError(null)

    const previous = overview
    setOverview((current) => {
      if (!current) return current
      const nextManual = current.manualItems.filter((row) => row.id !== item.id)
      const doneRow: TodoItem = {
        ...item,
        status: 'done',
        doneAt: new Date().toISOString(),
      }
      return {
        ...current,
        manualItems: nextManual,
        recentDoneManual: [doneRow, ...current.recentDoneManual].slice(0, 10),
      }
    })

    clearUndoTimer()
    setUndoToast({ id: item.id, title: item.title })
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null)
      undoTimerRef.current = null
    }, 4000)

    try {
      const response = await fetch(`/api/todos/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: true }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Catatan belum berhasil diperbarui.')
    } catch (cause) {
      clearUndoTimer()
      setUndoToast(null)
      if (previous) setOverview(previous)
      setError(cause instanceof Error ? cause.message : 'Catatan belum berhasil diperbarui.')
    }
  }

  async function undoManualComplete(todoId: string) {
    clearUndoTimer()
    setUndoToast(null)
    setBusyId(todoId)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${todoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: false }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Catatan belum berhasil dikembalikan.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catatan belum berhasil dikembalikan.')
    } finally {
      setBusyId(null)
    }
  }

  function startEdit(item: TodoItem) {
    setEditingId(item.id)
    setEditDraft({
      title: item.title,
      dueDate: item.dueAt ?? '',
      priority: item.priority,
    })
  }

  async function saveEdit() {
    if (!editingId || !editDraft || busyId) return
    if (editDraft.title.trim().length < 2) return
    setBusyId(editingId)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${editingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editDraft.title.trim(),
          dueDate: editDraft.dueDate || null,
          priority: editDraft.priority,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Catatan belum berhasil diubah.')
      setEditingId(null)
      setEditDraft(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catatan belum berhasil diubah.')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDeleteManual() {
    if (!pendingDelete) return
    const target = pendingDelete
    setBusyId(target.id)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${target.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Catatan belum berhasil dihapus.')
      setPendingDelete(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catatan belum berhasil dihapus.')
    } finally {
      setBusyId(null)
    }
  }

  async function addFeatureTarget(action: FeatureTargetAction, targetId?: string | null) {
    const key = `${action}:${targetId ?? 'any'}`
    if (addingFeatureKey || busyId) return
    setAddingFeatureKey(key)
    setError(null)
    setQuickNotice(null)
    try {
      const response = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'feature',
          action,
          targetId: targetId ?? null,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Target fitur belum berhasil ditambahkan.')
      setActiveQuickTab(null)
      if (body?.alreadyExists) {
        setQuickNotice('Target fitur ini sudah ada di Langkah Fokus hari ini.')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Target fitur belum berhasil ditambahkan.')
    } finally {
      setAddingFeatureKey(null)
    }
  }

  async function removeUserFeatureTarget(item: TodoItem) {
    if (busyId || pickingExtra) return
    setBusyId(item.id)
    setError(null)
    try {
      const response = await fetch(`/api/todos/${item.id}`, { method: 'DELETE' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Target belum berhasil dibatalkan.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Target belum berhasil dibatalkan.')
    } finally {
      setBusyId(null)
    }
  }

  async function addManualNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = noteTitle.trim()
    if (trimmed.length < 2 || addingNote) return
    setAddingNote(true)
    setError(null)
    setQuickNotice(null)
    try {
      const response = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          dueDate: noteDueOpen ? noteDueDate || null : null,
          priority: notePriority,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Catatan belum berhasil ditambahkan.')
      setNoteTitle('')
      setNoteDueDate('')
      setNoteDueOpen(false)
      setNotePriority(false)
      setActiveQuickTab(null)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catatan belum berhasil ditambahkan.')
    } finally {
      setAddingNote(false)
    }
  }

  const today = overview?.todayKey ?? wibTodayFallback()
  const progress = overview?.progress ?? { completed: 0, total: 0, percent: 0 }
  const streak = overview?.streak
  const focusItems = overview?.focusItems ?? []
  const cvReadinessItems = overview?.cvReadinessItems ?? []
  const recentDoneCvReadiness = overview?.recentDoneCvReadiness ?? []
  const manualItems = overview?.manualItems ?? []
  const recentDoneManual = overview?.recentDoneManual ?? []
  const extraAvailable = overview?.extraAvailable ?? false
  const remainingFocusCount = overview?.remainingFocusCount ?? 0

  const openFocusItems = focusItems.filter((item) => item.status === 'open')
  const allFocusDoneToday = progress.total > 0 && progress.completed >= progress.total
  const openFocusCount = openFocusItems.length
  const pillStyle = streak ? streakPillMeta[streak.state] : streakPillMeta.starter

  return (
    <>
      <section
        className="overflow-hidden rounded-[20px] border border-line bg-surface"
        aria-label="Fokus hari ini dan streak"
      >
        {/* Header ringkas 1 baris: Ring Fokus + Judul + Streak Inline */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-gradient-to-r from-surface via-page/50 to-brand-50/60 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <ProgressRing percent={progress.percent} allDone={allFocusDoneToday} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-heading">
                  Fokus Hari Ini
                </h2>
                {allFocusDoneToday ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2Icon className="h-3 w-3" />
                    Tercapai
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                    <SparklesIcon className="h-3 w-3" />
                    {openFocusCount} aktif
                  </span>
                )}
                {remainingFocusCount > 0 && (
                  <span className="text-[11px] font-medium text-muted">
                    +{remainingFocusCount} antrean
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {loading
                  ? 'Memuat target fokus harianmu...'
                  : progress.total === 0
                    ? 'Semua target fokus otomatis sudah bersih.'
                    : `${progress.completed} dari ${progress.total} target fokus selesai hari ini`}
              </p>
            </div>
          </div>

          {streak && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${pillStyle.container}`}
                title={streak.message}
              >
                {pillStyle.isPause ? (
                  <PauseIcon className={`h-3.5 w-3.5 ${pillStyle.iconClass}`} />
                ) : (
                  <FlameIcon className={`h-3.5 w-3.5 ${pillStyle.iconClass}`} />
                )}
                <span>{streak.days > 0 ? `${streak.days} hari streak` : '0 hari streak'}</span>
                <span className="opacity-50">·</span>
                <span className="font-semibold">{pillStyle.badgeText}</span>
              </span>

              {streak.weekDays.length > 0 && (
                <div
                  className="hidden items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 sm:flex"
                  role="list"
                  aria-label="Aktivitas 7 hari minggu ini"
                >
                  {streak.weekDays.map((day) => {
                    const isToday = day.day === today
                    return (
                      <span
                        key={day.day}
                        role="listitem"
                        title={`${day.label}: ${
                          day.status === 'active'
                            ? 'Aktif'
                            : day.status === 'grace'
                              ? 'Jeda mingguan'
                              : day.status === 'today_pending'
                                ? 'Hari ini belum aktif'
                                : day.status === 'missed'
                                  ? 'Tidak aktif'
                                  : 'Mendatang'
                        }`}
                        className={`grid h-5 w-5 place-items-center rounded-full text-[9px] font-bold ${
                          day.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : day.status === 'grace'
                              ? 'bg-brand-50 text-brand-700'
                              : day.status === 'today_pending'
                                ? 'border border-dashed border-brand-500 bg-surface text-brand-700'
                                : day.status === 'missed'
                                  ? 'bg-slate-100 text-slate-400'
                                  : 'bg-page text-muted'
                        } ${isToday ? 'ring-1 ring-brand-400' : ''}`}
                      >
                        {day.status === 'active' ? (
                          <CheckIcon className="h-3 w-3" />
                        ) : day.status === 'grace' ? (
                          <PauseIcon className="h-2.5 w-2.5" />
                        ) : day.status === 'missed' ? (
                          <MinusIcon className="h-2.5 w-2.5" />
                        ) : (
                          day.label.slice(0, 1)
                        )}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="mx-5 mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        {/* Langkah Fokus: langsung tampil semua dalam grid 2 kolom yang ringkas */}
        <div className="px-5 py-3.5">
          {loading ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-line bg-page px-4 py-4 text-xs text-body">
              <LoaderCircleIcon className="h-4 w-4 animate-spin text-brand-600" />
              Menyiapkan langkah fokus terbaik untukmu hari ini...
            </div>
          ) : (
            <div className="space-y-2.5">
              {allFocusDoneToday && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                      <CheckCircle2Icon className="h-4 w-4" />
                    </span>
                    <p className="text-xs font-bold text-emerald-900">
                      Target hari ini tercapai! Seluruh target fokus hari ini sudah diselesaikan.
                    </p>
                  </div>
                  {extraAvailable && (
                    <button
                      type="button"
                      onClick={() => void handlePickExtra()}
                      disabled={pickingExtra}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
                    >
                      {pickingExtra ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <PlusIcon className="h-3.5 w-3.5" />
                      )}
                      Ambil 1 tugas lagi
                    </button>
                  )}
                </div>
              )}

              {focusItems.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line bg-page px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-heading">Belum ada langkah fokus tertunda</p>
                    <p className="text-[11px] text-muted">Semua rekomendasi saat ini sudah diselesaikan atau sedang dijeda.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href="/dashboard/analisis-baru" className={buttonVariants({ size: 'sm' })}>
                      Analisis CV
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Link>
                    {extraAvailable && (
                      <button
                        type="button"
                        onClick={() => void handlePickExtra()}
                        disabled={pickingExtra}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-heading transition hover:bg-brand-50"
                      >
                        {pickingExtra ? (
                          <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <PlusIcon className="h-3.5 w-3.5" />
                        )}
                        Ambil 1 tugas lagi
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid gap-2.5 lg:grid-cols-2">
                  {focusItems.map((item) => {
                    const badge = sourceBadgeMeta[item.source] ?? sourceBadgeMeta.manual
                    const helper = metaString(item.meta, 'helper')
                    const ctaLabel = metaString(item.meta, 'ctaLabel') ?? 'Buka Fitur'
                    const deadlineLabel = metaString(item.meta, 'deadlineLabel')
                    const completionPct = metaNumber(item.meta, 'completionPct')
                    const isExtra = metaBoolean(item.meta, 'pickedExtra')

                    if (item.status === 'done') {
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                              <CheckIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}>
                                  {badge.label}
                                </span>
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  Selesai
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs font-semibold text-body line-through" title={item.title}>
                                {item.title}
                              </p>
                            </div>
                          </div>
                          {item.href && (
                            <Link
                              href={item.href}
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-surface px-2.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-50"
                            >
                              Lihat
                              <ArrowRightIcon className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      )
                    }

                    return (
                      <article
                        key={item.id}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-line bg-page/40 px-3.5 py-3 transition hover:border-brand-200 hover:bg-surface sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}>
                              {badge.label}
                            </span>
                            {deadlineLabel && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                <CalendarClockIcon className="h-2.5 w-2.5" />
                                {deadlineLabel}
                              </span>
                            )}
                            {item.priority && !deadlineLabel && (
                              <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                                Prioritas tinggi
                              </span>
                            )}
                            {isExtra && (
                              <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                                Tambahan hari ini
                              </span>
                            )}
                            {item.kind === 'user_feature_target' && (
                              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                Pilihanmu
                              </span>
                            )}
                            {completionPct !== null && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {completionPct}% terisi
                              </span>
                            )}
                          </div>

                          <h4 className="mt-1 truncate text-xs font-bold text-heading sm:text-sm" title={item.title}>
                            {item.href ? (
                              <Link href={item.href} className="hover:text-brand-700 hover:underline">
                                {item.title}
                              </Link>
                            ) : (
                              item.title
                            )}
                          </h4>

                          {helper && (
                            <p className="mt-0.5 truncate text-[11px] text-muted" title={helper}>
                              {helper}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <Link
                            href={item.href ?? '/dashboard'}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700"
                          >
                            {ctaLabel}
                            <ArrowRightIcon className="h-3 w-3" />
                          </Link>
                          {item.kind === 'user_feature_target' ? (
                            <button
                              type="button"
                              onClick={() => void removeUserFeatureTarget(item)}
                              disabled={busyId === item.id || pickingExtra}
                              title="Batalkan target pilihan ini"
                              aria-label={`Batalkan target: ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            >
                              {busyId === item.id ? (
                                <LoaderCircleIcon className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2Icon className="h-3.5 w-3.5" />
                              )}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void skipFocusItem(item)}
                                disabled={busyId === item.id || pickingExtra}
                                title="Sembunyikan tugas ini selama 3 hari"
                                aria-label={`Lewati 3 hari: ${item.title}`}
                                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-muted transition hover:border-brand-200 hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                              >
                                {busyId === item.id ? (
                                  <LoaderCircleIcon className="h-3 w-3 animate-spin" />
                                ) : (
                                  <SkipForwardIcon className="h-3 w-3" />
                                )}
                                <span>Lewati</span>
                              </button>
                              {(item.kind === 'fix_cv_bullet' || item.kind === 'complete_cv') && (
                                <button
                                  type="button"
                                  onClick={() => void dismissFocusItem(item)}
                                  disabled={busyId === item.id || pickingExtra}
                                  title="Sembunyikan saran ini secara permanen (tidak menambah streak)"
                                  aria-label={`Sudah sesuai: ${item.title}`}
                                  className="inline-flex h-8 items-center justify-center rounded-lg px-2 text-[11px] font-semibold text-muted transition hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                                >
                                  Sesuai
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}

              {!allFocusDoneToday && focusItems.length > 0 && extraAvailable && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <p className="text-[11px] text-muted">
                    Tugas fokus otomatis selesai saat aksimu tersimpan di fitur terkait.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handlePickExtra()}
                    disabled={pickingExtra || Boolean(busyId)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-bold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                  >
                    {pickingExtra ? (
                      <LoaderCircleIcon className="h-3 w-3 animate-spin" />
                    ) : (
                      <PlusIcon className="h-3 w-3" />
                    )}
                    Ambil 1 tugas lagi
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bawah: Todolist Kesiapan CV + Catatan Pribadi */}
        <div className="border-t border-line bg-page/40 px-5 py-3">
          {(cvReadinessItems.length > 0 || recentDoneCvReadiness.length > 0) && (
            <div className="mb-3 rounded-xl border border-brand-200/80 bg-surface px-3 py-2.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-800">
                    Analisis CV
                  </span>
                  <h4 className="text-xs font-bold text-heading">Todolist Kesiapan CV</h4>
                </div>
                <span className="text-[11px] font-medium text-muted">
                  {cvReadinessItems.length} perlu dibereskan
                </span>
              </div>

              {cvReadinessItems.length > 0 && (
                <div className="divide-y divide-line">
                  {cvReadinessItems.map((item) => {
                    const effortLabel = metaString(item.meta, 'effortLabel')
                    return (
                      <div key={item.id} className="flex flex-wrap items-center gap-2.5 py-2">
                        <button
                          type="button"
                          onClick={() => void completeCvReadinessOptimistic(item)}
                          disabled={busyId === item.id}
                          aria-label={`Tandai selesai: ${item.title}`}
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-brand-200 bg-surface text-transparent transition hover:border-brand-600 hover:bg-brand-600 hover:text-white disabled:opacity-50"
                        >
                          <CheckIcon className="h-3.5 w-3.5" />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-xs font-bold text-heading" title={item.title}>
                              {item.title}
                            </p>
                            {effortLabel && (
                              <span className="rounded-full border border-line bg-page px-2 py-0.5 text-[10px] font-semibold text-muted">
                                {effortLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {item.href && (
                            <Link
                              href={item.href}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-[11px] font-bold text-brand-800 transition hover:bg-brand-100"
                            >
                              Buka Bagian
                              <ArrowRightIcon className="h-3 w-3" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => void dismissCvReadinessItem(item)}
                            disabled={busyId === item.id}
                            title="Sembunyikan item ini"
                            aria-label={`Sembunyikan: ${item.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <XIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {recentDoneCvReadiness.length > 0 && (
                <div className="mt-1.5 space-y-1 border-t border-line pt-1.5">
                  {recentDoneCvReadiness.map((doneItem) => (
                    <div key={doneItem.id} className="flex items-center justify-between gap-2 py-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                          <CheckIcon className="h-3 w-3" />
                        </span>
                        <span className="truncate text-xs text-muted line-through">
                          {doneItem.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void undoManualComplete(doneItem.id)}
                        disabled={busyId === doneItem.id}
                        className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-line bg-surface px-2 text-[10px] font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                      >
                        <RotateCcwIcon className="h-2.5 w-2.5" />
                        Urungkan
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {manualItems.length > 0 && (
            <div className="mb-2.5 divide-y divide-line rounded-xl border border-line bg-surface px-3">
              {manualItems.map((item) => {
                if (editingId === item.id && editDraft) {
                  return (
                    <div key={item.id} className="my-1.5 rounded-lg border border-brand-200 bg-page p-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={editDraft.title}
                          maxLength={200}
                          autoFocus
                          onChange={(event) =>
                            setEditDraft({ ...editDraft, title: event.target.value })
                          }
                          aria-label="Ubah judul catatan pribadi"
                          className="h-8 min-w-[160px] flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-heading outline-none focus:border-brand-600"
                        />
                        <input
                          type="date"
                          value={editDraft.dueDate}
                          onChange={(event) =>
                            setEditDraft({ ...editDraft, dueDate: event.target.value })
                          }
                          aria-label="Ubah target tanggal"
                          className="h-8 rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-heading outline-none focus:border-brand-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({ ...editDraft, priority: !editDraft.priority })
                          }
                          aria-pressed={editDraft.priority}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                            editDraft.priority
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-line bg-surface text-body'
                          }`}
                        >
                          <StarIcon className="h-3 w-3" />
                          Penting
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEdit()}
                          disabled={editDraft.title.trim().length < 2 || busyId === item.id}
                          className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-3 text-[11px] font-bold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null)
                            setEditDraft(null)
                          }}
                          className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-body hover:bg-brand-50"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )
                }

                return (
                  <div key={item.id} className="flex flex-wrap items-center gap-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => void completeManualOptimistic(item)}
                      disabled={busyId === item.id}
                      aria-label={`Tandai catatan selesai: ${item.title}`}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-brand-200 bg-surface text-transparent transition hover:border-brand-600 hover:bg-brand-600 hover:text-white disabled:opacity-50"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                    </button>

                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-bold text-heading">
                        {item.title}
                      </p>
                      {item.priority && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <StarIcon className="h-2.5 w-2.5" />
                          Penting
                        </span>
                      )}
                      {item.dueAt && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${dueClass(item.dueAt, today)}`}
                        >
                          <Clock3Icon className="h-2.5 w-2.5" />
                          {dueLabel(item.dueAt, today)} · {formatDate(item.dueAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        disabled={busyId === item.id}
                        aria-label={`Edit catatan: ${item.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface text-body transition hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                      >
                        <PencilIcon className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(item)}
                        disabled={busyId === item.id}
                        aria-label={`Hapus catatan: ${item.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-surface text-body transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2Icon className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {undoToast && (
            <div
              role="status"
              aria-live="polite"
              className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-heading px-3.5 py-2 text-xs text-white shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-2">
                <CheckCircle2Icon className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="truncate font-medium">
                  Catatan &ldquo;{undoToast.title}&rdquo; ditandai selesai.
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void undoManualComplete(undoToast.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-brand-500"
                >
                  <RotateCcwIcon className="h-3 w-3" />
                  Urungkan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearUndoTimer()
                    setUndoToast(null)
                  }}
                  aria-label="Tutup pemberitahuan"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {quickNotice && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-medium text-brand-800">
              <span>{quickNotice}</span>
              <button
                type="button"
                onClick={() => setQuickNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="text-brand-700 hover:text-heading"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Bar Chip Fitur: Quick-Add Target Terhubung ke Fitur + Catatan Pribadi */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-heading">
              <PlusIcon className="h-3.5 w-3.5 text-brand-600" />
              Tambah Target:
            </span>

            {(
              [
                {
                  id: 'learning' as const,
                  label: 'Belajar Kelas',
                  Icon: GraduationCapIcon,
                  activeClass: 'border-indigo-300 bg-indigo-50 text-indigo-800',
                },
                {
                  id: 'tryout' as const,
                  label: 'Kerjakan Tryout',
                  Icon: CompassIcon,
                  activeClass: 'border-amber-300 bg-amber-50 text-amber-800',
                },
                {
                  id: 'cv' as const,
                  label: 'Analisis / CV',
                  Icon: FileTextIcon,
                  activeClass: 'border-brand-300 bg-brand-50 text-brand-800',
                },
                {
                  id: 'application' as const,
                  label: 'Lamaran',
                  Icon: BriefcaseBusinessIcon,
                  activeClass: 'border-sky-300 bg-sky-50 text-sky-800',
                },
                {
                  id: 'manual' as const,
                  label: 'Catatan Pribadi',
                  Icon: StickyNoteIcon,
                  activeClass: 'border-slate-300 bg-slate-100 text-slate-800',
                },
              ] as const
            ).map(({ id, label, Icon, activeClass }) => {
              const isOpen = activeQuickTab === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => {
                    setQuickNotice(null)
                    setActiveQuickTab(isOpen ? null : id)
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                    isOpen
                      ? activeClass
                      : 'border-line bg-surface text-body hover:border-brand-200 hover:bg-brand-50/50 hover:text-heading'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>

          {/* Panel Kontekstual Quick-Add sesuai chip yang dipilih */}
          {activeQuickTab && activeQuickTab !== 'manual' && (
            <div className="mt-2.5 rounded-xl border border-line bg-surface p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-heading">
                  {activeQuickTab === 'learning'
                    ? 'Pilih target belajar kelas (otomatis selesai saat 1 materi atau kuis tuntas):'
                    : activeQuickTab === 'tryout'
                      ? 'Pilih target latihan Tryout (otomatis selesai setelah dikerjakan/direview):'
                      : activeQuickTab === 'cv'
                        ? 'Pilih target Analisis atau CV Builder:'
                        : 'Pilih target tracker lamaran & lowongan:'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveQuickTab(null)}
                  aria-label="Tutup pilihan target"
                  className="text-muted hover:text-heading"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeQuickTab === 'learning' && (
                  <>
                    {(overview?.featureCatalog?.courses ?? []).map((course) => {
                      const key = `learning_course:${course.id}`
                      const busy = addingFeatureKey === key
                      return (
                        <button
                          key={course.id}
                          type="button"
                          disabled={Boolean(addingFeatureKey)}
                          onClick={() => void addFeatureTarget('learning_course', course.id)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-left text-xs font-semibold text-indigo-900 transition hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {busy ? (
                            <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <PlusIcon className="h-3.5 w-3.5 text-indigo-600" />
                          )}
                          <span>
                            {course.enrolled ? `Lanjutkan: ${course.title}` : `Mulai: ${course.title}`}
                            {course.enrolled && course.totalCount > 0 ? ` (${course.doneCount}/${course.totalCount})` : ''}
                          </span>
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() => void addFeatureTarget('learning_browse')}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-page px-3 py-1.5 text-xs font-semibold text-body transition hover:border-brand-200 hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                    >
                      {addingFeatureKey === 'learning_browse:any' ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <GraduationCapIcon className="h-3.5 w-3.5 text-brand-600" />
                      )}
                      <span>Belajar 1 materi kelas bebas</span>
                    </button>
                  </>
                )}

                {activeQuickTab === 'tryout' && (
                  <>
                    {(overview?.featureCatalog?.tryouts ?? []).map((exam) => {
                      const key = `tryout_exam:${exam.id}`
                      const busy = addingFeatureKey === key
                      return (
                        <button
                          key={exam.id}
                          type="button"
                          disabled={Boolean(addingFeatureKey)}
                          onClick={() => void addFeatureTarget('tryout_exam', exam.id)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-left text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                        >
                          {busy ? (
                            <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <PlusIcon className="h-3.5 w-3.5 text-amber-700" />
                          )}
                          <span>Kerjakan: {exam.title}</span>
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() => void addFeatureTarget('tryout_practice')}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-page px-3 py-1.5 text-xs font-semibold text-body transition hover:border-brand-200 hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                    >
                      {addingFeatureKey === 'tryout_practice:any' ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CompassIcon className="h-3.5 w-3.5 text-brand-600" />
                      )}
                      <span>Kerjakan 1 simulasi Tryout SKD</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() =>
                        void addFeatureTarget(
                          'tryout_review',
                          overview?.featureCatalog?.latestReviewAttempt?.attemptId ?? null,
                        )
                      }
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-page px-3 py-1.5 text-xs font-semibold text-body transition hover:border-brand-200 hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                    >
                      {addingFeatureKey?.startsWith('tryout_review:') ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2Icon className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      <span>
                        {overview?.featureCatalog?.latestReviewAttempt
                          ? `Review pembahasan: ${overview.featureCatalog.latestReviewAttempt.examTitle}`
                          : 'Review pembahasan Tryout'}
                      </span>
                    </button>
                  </>
                )}

                {activeQuickTab === 'cv' && (
                  <>
                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() => void addFeatureTarget('analysis_new')}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-semibold text-brand-900 transition hover:bg-brand-100 disabled:opacity-50"
                    >
                      {addingFeatureKey === 'analysis_new:any' ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <SparklesIcon className="h-3.5 w-3.5 text-brand-600" />
                      )}
                      <span>Analisis CV baru dengan AI</span>
                    </button>

                    {overview?.featureCatalog?.latestAnalysis && (
                      <button
                        type="button"
                        disabled={Boolean(addingFeatureKey)}
                        onClick={() =>
                          void addFeatureTarget(
                            'analysis_import',
                            overview.featureCatalog?.latestAnalysis?.id ?? null,
                          )
                        }
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50/40 px-3 py-1.5 text-xs font-semibold text-brand-900 transition hover:bg-brand-100 disabled:opacity-50"
                      >
                        {addingFeatureKey?.startsWith('analysis_import:') ? (
                          <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <PlusIcon className="h-3.5 w-3.5 text-brand-600" />
                        )}
                        <span>Impor analisis {overview.featureCatalog.latestAnalysis.targetRole} ke CV</span>
                      </button>
                    )}

                    {(overview?.featureCatalog?.resumes ?? []).map((resume) => {
                      const key = `resume_edit:${resume.id}`
                      const busy = addingFeatureKey === key
                      return (
                        <button
                          key={resume.id}
                          type="button"
                          disabled={Boolean(addingFeatureKey)}
                          onClick={() => void addFeatureTarget('resume_edit', resume.id)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {busy ? (
                            <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <PencilIcon className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>Perbarui CV: {resume.title}</span>
                        </button>
                      )
                    })}

                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() => void addFeatureTarget('resume_new')}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-page px-3 py-1.5 text-xs font-semibold text-body transition hover:border-brand-200 hover:bg-brand-50 hover:text-heading disabled:opacity-50"
                    >
                      {addingFeatureKey === 'resume_new:any' ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileTextIcon className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      <span>Buat draft CV baru</span>
                    </button>
                  </>
                )}

                {activeQuickTab === 'application' && (
                  <>
                    <button
                      type="button"
                      disabled={Boolean(addingFeatureKey)}
                      onClick={() => void addFeatureTarget('application_add')}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs font-semibold text-sky-900 transition hover:bg-sky-100 disabled:opacity-50"
                    >
                      {addingFeatureKey === 'application_add:any' ? (
                        <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <PlusIcon className="h-3.5 w-3.5 text-sky-700" />
                      )}
                      <span>Catat 1 lamaran kerja baru di Tracker</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Form Catatan Pribadi Bebas (dibuka saat chip Catatan Pribadi aktif) */}
          {activeQuickTab === 'manual' && (
            <form onSubmit={addManualNote} className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2.5">
              <label className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-page px-3 focus-within:border-brand-600 focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand-100">
                <StickyNoteIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                <span className="sr-only">Tambah catatan pribadi</span>
                <input
                  autoFocus
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setNoteTitle('')
                      setNoteDueOpen(false)
                      setNoteDueDate('')
                      setNotePriority(false)
                      setActiveQuickTab(null)
                    }
                  }}
                  maxLength={200}
                  placeholder="Ketik catatan pribadi bebas, mis. siapkan berkas SKCK..."
                  className="min-w-0 flex-1 bg-transparent text-xs text-heading outline-none placeholder:text-muted"
                />
              </label>

              <button
                type="button"
                onClick={() => setNotePriority((current) => !current)}
                aria-pressed={notePriority}
                className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition ${
                  notePriority
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-line bg-page text-body hover:bg-brand-50'
                }`}
              >
                <StarIcon className={`h-3.5 w-3.5 ${notePriority ? 'text-amber-600' : 'text-muted'}`} />
                <span>Penting</span>
              </button>

              {noteDueOpen ? (
                <label className="flex h-9 items-center gap-1.5 rounded-xl border border-brand-300 bg-brand-50 px-2.5 text-xs font-semibold text-brand-700">
                  <span>Tenggat</span>
                  <input
                    type="date"
                    value={noteDueDate}
                    min={today}
                    onChange={(event) => setNoteDueDate(event.target.value)}
                    className="bg-transparent text-xs font-bold text-heading outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDueOpen(false)
                      setNoteDueDate('')
                    }}
                    aria-label="Hapus tenggat"
                    className="text-muted hover:text-red-600"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </label>
              ) : (
                <button
                  type="button"
                  onClick={() => setNoteDueOpen(true)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-page px-2.5 text-xs font-semibold text-body transition hover:bg-brand-50"
                >
                  <Clock3Icon className="h-3.5 w-3.5 text-muted" />
                  <span>Tenggat</span>
                </button>
              )}

              <button
                type="submit"
                disabled={addingNote || noteTitle.trim().length < 2}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {addingNote ? (
                  <LoaderCircleIcon className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlusIcon className="h-3.5 w-3.5" />
                )}
                Tambah
              </button>
            </form>
          )}

          {/* Riwayat selesai 24 jam untuk catatan manual */}
          {recentDoneManual.length > 0 && (
            <div className="mt-3 pt-2">
              <button
                type="button"
                onClick={() => setShowHistory((open) => !open)}
                aria-expanded={showHistory}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-body transition hover:text-brand-700"
              >
                {showHistory ? (
                  <ChevronUpIcon className="h-4 w-4" />
                ) : (
                  <ChevronDownIcon className="h-4 w-4" />
                )}
                {recentDoneManual.length} catatan selesai (24 jam terakhir)
              </button>

              {showHistory && (
                <div className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface px-4">
                  {recentDoneManual.map((doneItem) => (
                    <div key={doneItem.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                          <CheckIcon className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-xs text-muted line-through">
                          {doneItem.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void undoManualComplete(doneItem.id)}
                        disabled={busyId === doneItem.id}
                        className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                      >
                        <RotateCcwIcon className="h-3 w-3" />
                        Buka lagi
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <ConfirmationDialog
        open={pendingDelete !== null}
        variant="danger"
        title="Hapus catatan pribadi?"
        description="Catatan akan dihapus permanen dari daftar dan tidak dapat dikembalikan."
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        busy={pendingDelete !== null && busyId === pendingDelete.id}
        details={
          pendingDelete ? (
            <p className="font-bold text-heading">{pendingDelete.title}</p>
          ) : null
        }
        onCancel={() => {
          if (pendingDelete && busyId !== pendingDelete.id) {
            setPendingDelete(null)
          }
        }}
        onConfirm={() => void confirmDeleteManual()}
      />
    </>
  )
}
