'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CirclePause,
  Flag,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  WifiOff,
  XCircle,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CalendarClock, Clock3, ShieldCheck, Trophy } from '@/components/ui/theme-icons'
import * as React from 'react'

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import {
  clearLocalAttempt,
  mergeOnResume,
  pruneStaleLocalAttempts,
  readLocalAttempt,
  writeLocalAttempt,
} from '../attempt-local-cache'
import type { PublicTryoutAttemptState as TryoutAttemptState } from '../attempt.service'
import type { PublicTryoutExam } from '../service'
import type { SkdResult } from '../scoring'
import { formatWibDateTime, getSimulationPhase, type SimulationPhase } from '../simulation'
import { resolveSkdPackageType } from '../skd-validation'
import { orderTryoutQuestions } from '../question-order'
import { TryoutFormattedText } from './TryoutFormattedText'
import {
  buildSubtopicInsights,
  type TopicInsight,
} from '../subtopic-insights'
import { SKD_SUBTOPICS, findSubtopic, getSubtopicsByTopic } from '../subtopics'

type TryoutResult = {
  score: number | null
  correct: number
  total: number
  unanswered: number
  passed: boolean | null
  passingScore: number
  sections: Array<{ id: string; title: string; correct: number; total: number; score: number | null }>
  personality?: Array<{ dimension: string; total: number; maximum: number; answered: number }>
  points?: number
  maxPoints?: number
  topics?: Array<{
    topicSlug: string
    points: number
    maxPoints: number
    passingScore?: number | null
    passed?: boolean | null
    score?: number | null
    correct?: number
    total?: number
  }>
  subtopics?: Array<{
    subtopicSlug: string | null
    topicSlug: string
    groupSlug: string | null
    points: number
    maxPoints: number
    correct: number
    answered: number
    unanswered: number
    total: number
  }>
  reviews: Array<{
    sectionId: string
    sectionTitle: string
    questionId: string
    prompt: string
    questionImageUrl: string | null
    questionType: 'single_correct' | 'weighted_choice'
    selectedAnswer: string | null
    correctAnswer: string | null
    options?: Array<{ id: string; label: string; isCorrect: boolean; isSelected: boolean }>
    isCorrect: boolean | null
    scoreAwarded: number
    maxScore: number
    explanation: string
    explanationImageUrl: string | null
    topicSlug?: string
    subtopicSlug?: string | null
  }>
}

function TryoutReviewOptions({ review }: { review: TryoutResult['reviews'][number] }) {
  if (!review.options?.length) return <>
    <div><strong>Jawabanmu:</strong><TryoutFormattedText text={review.selectedAnswer ?? 'Tidak dijawab'} /></div>
    {review.correctAnswer && <div><strong>Jawaban benar:</strong><TryoutFormattedText text={review.correctAnswer} /></div>}
  </>
  return <div className="space-y-2" aria-label="Pilihan jawaban">
    {review.options.map((option, index) => {
      const correct = review.questionType === 'single_correct' && option.isCorrect
      return <div key={option.id} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${correct ? 'border-emerald-300 bg-emerald-50' : option.isSelected ? 'border-blue-300 bg-blue-50' : 'border-[color:var(--hx-dce7f5)] bg-white'}`}>
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${correct ? 'bg-emerald-600 text-white' : 'bg-[color:var(--hx-edf4ff)] text-brand-700'}`}>{String.fromCharCode(65 + index)}</span>
        <div className="min-w-0 flex-1 pt-0.5 font-normal"><TryoutFormattedText text={option.label} /></div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1 text-xs font-bold">
          {correct && <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Benar</span>}
          {option.isSelected && <span className={correct ? 'text-emerald-700' : 'text-blue-700'}>Pilihanmu</span>}
        </div>
      </div>
    })}
    {!review.selectedAnswer && <p className="text-xs text-[color:var(--hx-7184a1)]">Kamu tidak menjawab soal ini.</p>}
  </div>
}

function formatTimer(value: number) {
  const minutes = Math.floor(value / 60).toString().padStart(2, '0')
  const seconds = (value % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function TryoutRunner({ exam, backHref = '/tryout', initialAttempt = null }: { exam: PublicTryoutExam; backHref?: string; initialAttempt?: TryoutAttemptState | null }) {
  const [started, setStarted] = React.useState(() => Boolean(initialAttempt))
  const [attemptId, setAttemptId] = React.useState<string | null>(() => initialAttempt?.attemptId ?? null)
  const [attemptNumber, setAttemptNumber] = React.useState<number | null>(() => initialAttempt?.attemptNumber ?? null)
  const [remainingAttempts, setRemainingAttempts] = React.useState<number | null>(() => initialAttempt?.remainingAttempts ?? exam.attemptLimit)
  const [attemptSections, setAttemptSections] = React.useState<TryoutAttemptState['sections'] | null>(() => initialAttempt?.sections ?? null)
  const [attemptSectionless, setAttemptSectionless] = React.useState<boolean | null>(() => initialAttempt?.sectionless ?? null)
  const [phase, setPhase] = React.useState<'section' | 'break'>(() => initialAttempt?.phase === 'break' ? 'break' : 'section')
  const [sectionIndex, setSectionIndex] = React.useState(() => initialAttempt?.sectionIndex ?? 0)
  const [questionIndex, setQuestionIndex] = React.useState(() => initialAttempt?.questionIndex ?? 0)
  const [answers, setAnswers] = React.useState<Record<string, string>>(() => initialAttempt?.answers ?? {})
  const [remaining, setRemaining] = React.useState(() => initialAttempt?.phase === 'section' ? initialAttempt.secondsRemaining : ((exam.sections[0]?.durationMinutes ?? exam.durationMinutes) * 60))
  const [breakRemaining, setBreakRemaining] = React.useState(() => initialAttempt?.phase === 'break' ? initialAttempt.secondsRemaining : 0)
  const [submitting, setSubmitting] = React.useState(false)
  const [result, setResult] = React.useState<TryoutResult | null>(() => initialAttempt?.status === 'completed' ? initialAttempt.result : null)
  const [error, setError] = React.useState<string | null>(null)
  const [confirmFinish, setConfirmFinish] = React.useState(false)
  const [confirmSectionFinish, setConfirmSectionFinish] = React.useState(false)
  const [confirmSkipBreak, setConfirmSkipBreak] = React.useState(false)
  const [syncStatus, setSyncStatus] = React.useState<'saved' | 'unsynced' | 'offline'>('saved')
  const [otherTabDetected, setOtherTabDetected] = React.useState(false)
  const [resumeSyncNonce, setResumeSyncNonce] = React.useState(0)
  const submittedRef = React.useRef(false)
  const timerTransitionRef = React.useRef<string | null>(null)
  const attemptIdRef = React.useRef<string | null>(initialAttempt?.attemptId ?? null)
  const startedRef = React.useRef<boolean>(Boolean(initialAttempt))
  const hasResultRef = React.useRef<boolean>(initialAttempt?.status === 'completed')
  const phaseRef = React.useRef<'section' | 'break'>(initialAttempt?.phase === 'break' ? 'break' : 'section')
  const submittingRef = React.useRef<boolean>(false)
  const answersRef = React.useRef<Record<string, string>>(initialAttempt?.answers ?? {})
  const questionIndexRef = React.useRef<number>(initialAttempt?.questionIndex ?? 0)
  const localUpdatedAtRef = React.useRef<number>(0)
  const lastSyncedAtRef = React.useRef<number>(0)
  const syncPromiseRef = React.useRef<Promise<void> | null>(null)

  // SKD CPNS Subtopic states
  const isSkd = exam.scoringConfig?.profile === 'skd_cpns'
  const skdPackageMeta = React.useMemo(
    () => (isSkd ? resolveSkdPackageType(exam.scoringConfig, exam.sections) : null),
    [isSkd, exam.scoringConfig, exam.sections],
  )
  const [activeInsightTopic, setActiveInsightTopic] = React.useState<'twk' | 'tiu' | 'tkp' | null>(null)
  const [reviewTopicFilter, setReviewTopicFilter] = React.useState<'all' | 'twk' | 'tiu' | 'tkp'>('all')
  const [reviewSubtopicFilter, setReviewSubtopicFilter] = React.useState<string>('all')
  const [reviewOnlyWrong, setReviewOnlyWrong] = React.useState(false)
  const [reviewMarkedDone, setReviewMarkedDone] = React.useState(false)
  const [markingReviewDone, setMarkingReviewDone] = React.useState(false)
  const [reviewDoneFeedback, setReviewDoneFeedback] = React.useState<string | null>(null)
  const [isRanked, setIsRanked] = React.useState<boolean>(() => initialAttempt?.isRanked ?? false)
  const [reviewLocked, setReviewLocked] = React.useState<boolean>(() => initialAttempt?.reviewLocked ?? false)
  const [reviewOpensAt, setReviewOpensAt] = React.useState<string | null>(() => initialAttempt?.reviewOpensAt ?? null)
  const [simulationPhase, setSimulationPhase] = React.useState<SimulationPhase>(() =>
    initialAttempt?.simulationPhase ?? getSimulationPhase({
      mode: exam.mode,
      simulationOpensAt: exam.simulationOpensAt,
      simulationClosesAt: exam.simulationClosesAt,
    }),
  )
  const appliedUrlSubtopicRef = React.useRef(false)
  const reviewSectionRef = React.useRef<HTMLDivElement | null>(null)

  const activeSections = attemptSections ?? exam.sections
  const sectionless = attemptSectionless ?? exam.sectionless
  const orderedSections = React.useMemo(() => attemptId && exam.shuffleQuestions
    ? activeSections.map((section) => ({ ...section, questions: orderTryoutQuestions(section.questions, attemptId, section.id) }))
    : activeSections, [activeSections, attemptId, exam.shuffleQuestions])
  const orderedReviews = React.useMemo(() => {
    if (!result || !exam.shuffleQuestions) return result?.reviews ?? []
    const positions = new Map(orderedSections.flatMap((section, sectionIndex) => section.questions.map((question, questionIndex) => [question.id, sectionIndex * 300 + questionIndex] as const)))
    return [...result.reviews].sort((a, b) => (positions.get(a.questionId) ?? 0) - (positions.get(b.questionId) ?? 0))
  }, [result, exam.shuffleQuestions, orderedSections])

  const hasSubtopics = Boolean(
    isSkd &&
    result &&
    'subtopics' in result &&
    Array.isArray(result.subtopics) &&
    result.subtopics.length > 0
  )

  const subtopicInsights = React.useMemo(() => {
    if (!hasSubtopics || !result) return null
    return buildSubtopicInsights(result as unknown as SkdResult)
  }, [hasSubtopics, result])

  const selectedInsightTopic: TopicInsight | null = React.useMemo(() => {
    if (!subtopicInsights || subtopicInsights.topics.length === 0) return null
    if (activeInsightTopic) {
      const match = subtopicInsights.topics.find((t) => t.topicSlug === activeInsightTopic)
      if (match) return match
    }
    return subtopicInsights.topics[0] || null
  }, [subtopicInsights, activeInsightTopic])

  const filteredReviews = React.useMemo(() => {
    return orderedReviews.filter((review) => {
      if (reviewOnlyWrong && review.isCorrect !== false) {
        return false
      }
      if (isSkd && reviewTopicFilter !== 'all' && review.topicSlug !== reviewTopicFilter) {
        return false
      }
      if (isSkd && reviewSubtopicFilter !== 'all') {
        if (reviewSubtopicFilter === '__unlabeled__') {
          return !review.subtopicSlug
        }
        return review.subtopicSlug === reviewSubtopicFilter
      }
      return true
    })
  }, [orderedReviews, isSkd, reviewTopicFilter, reviewSubtopicFilter, reviewOnlyWrong])

  function handleFilterReviewToSubtopic(topicSlug: 'twk' | 'tiu' | 'tkp', subtopicSlug: string) {
    setReviewTopicFilter(topicSlug)
    setReviewSubtopicFilter(subtopicSlug)
    setReviewOnlyWrong(true)
    reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  React.useEffect(() => {
    if (!result || appliedUrlSubtopicRef.current || typeof window === 'undefined') return
    appliedUrlSubtopicRef.current = true
    const params = new URLSearchParams(window.location.search)
    const subtopicParam = params.get('subtopic')?.trim()
    if (subtopicParam) {
      if (subtopicParam === '__unlabeled__') {
        setReviewSubtopicFilter('__unlabeled__')
        setReviewOnlyWrong(true)
      } else {
        const matched = findSubtopic(subtopicParam)
        if (matched) {
          setReviewTopicFilter(matched.topicSlug)
          setReviewSubtopicFilter(matched.slug)
          setReviewOnlyWrong(true)
        }
      }
    }
    if (subtopicParam || window.location.hash === '#pembahasan') {
      window.setTimeout(() => {
        reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }, [result])

  async function handleMarkReviewDone() {
    if (!attemptId || markingReviewDone || reviewMarkedDone) return
    setMarkingReviewDone(true)
    setReviewDoneFeedback(null)
    try {
      const response = await fetch(`/api/tryouts/${exam.slug}/review-done`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId,
          ...(isSkd && reviewSubtopicFilter !== 'all' && reviewSubtopicFilter !== '__unlabeled__'
            ? { subtopicSlug: reviewSubtopicFilter }
            : {}),
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(body?.error ?? 'Gagal mencatat review selesai.')
      }
      setReviewMarkedDone(true)
      setReviewDoneFeedback('Review pembahasan dicatat. Fokus hari ini dan streak kamu sudah diperbarui.')
    } catch (cause) {
      setReviewDoneFeedback(cause instanceof Error ? cause.message : 'Gagal mencatat review selesai.')
    } finally {
      setMarkingReviewDone(false)
    }
  }
  const currentSection = orderedSections[sectionIndex]!
  const sectionQuestions = currentSection.questions
  const question = sectionQuestions[questionIndex]!
  const totalQuestions = activeSections.reduce((total, section) => total + section.questions.length, 0)
  const answered = Object.keys(answers).length
  const sectionAnswered = sectionQuestions.filter((item) => answers[item.id]).length

  const navigationGroups = React.useMemo(() => {
    const hasAnyTopic = sectionQuestions.some((q) => Boolean(q.topicSlug))
    if (!hasAnyTopic) {
      return [{ title: null, questions: sectionQuestions.map((q, idx) => ({ ...q, globalIndex: idx })) }]
    }
    const groups: Array<{ title: string; questions: Array<typeof sectionQuestions[number] & { globalIndex: number }> }> = []
    let currentTopic = ''
    let currentGroup: typeof groups[number] | null = null

    sectionQuestions.forEach((q, idx) => {
      const topic = (q.topicSlug ?? 'Lainnya').toUpperCase()
      if (topic !== currentTopic || !currentGroup) {
        currentTopic = topic
        currentGroup = { title: topic, questions: [] }
        groups.push(currentGroup)
      }
      currentGroup.questions.push({ ...q, globalIndex: idx })
    })
    return groups
  }, [sectionQuestions])
  const nextSection = orderedSections[sectionIndex + 1]

  const applyAttempt = React.useCallback((attempt: TryoutAttemptState) => {
    attemptIdRef.current = attempt.attemptId
    setAttemptId(attempt.attemptId)
    setAttemptNumber(attempt.attemptNumber)
    setRemainingAttempts(attempt.remainingAttempts)
    setAttemptSections(attempt.sections)
    setAttemptSectionless(attempt.sectionless)
    setIsRanked(attempt.isRanked)
    setReviewLocked(attempt.reviewLocked)
    setReviewOpensAt(attempt.reviewOpensAt)
    setSimulationPhase(attempt.simulationPhase)
    setSectionIndex(attempt.sectionIndex)
    questionIndexRef.current = attempt.questionIndex
    setQuestionIndex(attempt.questionIndex)

    if (attempt.status === 'completed') {
      if (typeof window !== 'undefined') {
        clearLocalAttempt(window.localStorage, attempt.attemptId)
      }
      answersRef.current = attempt.answers
      setAnswers(attempt.answers)
      localUpdatedAtRef.current = 0
      lastSyncedAtRef.current = 0
      hasResultRef.current = true
      startedRef.current = true
      setSyncStatus('saved')
      setOtherTabDetected(false)
      setResult(attempt.result)
      setStarted(true)
      return
    }

    let resolvedAnswers = attempt.answers
    let shouldSyncNow = false
    if (typeof window !== 'undefined') {
      const local = readLocalAttempt(window.localStorage, attempt.attemptId)
      const merged = mergeOnResume(attempt.answers, local)
      resolvedAnswers = merged.answers
      if (merged.needsSync && local) {
        localUpdatedAtRef.current = local.updatedAt
        lastSyncedAtRef.current = local.lastSyncedAt
        shouldSyncNow = true
        setSyncStatus('unsynced')
      } else {
        clearLocalAttempt(window.localStorage, attempt.attemptId)
        localUpdatedAtRef.current = 0
        lastSyncedAtRef.current = 0
        setSyncStatus('saved')
      }
    } else {
      localUpdatedAtRef.current = 0
      lastSyncedAtRef.current = 0
    }

    answersRef.current = resolvedAnswers
    setAnswers(resolvedAnswers)
    hasResultRef.current = false
    startedRef.current = true
    const nextPhase = attempt.phase === 'break' ? 'break' : 'section'
    phaseRef.current = nextPhase
    setStarted(true)
    setPhase(nextPhase)
    setRemaining(attempt.phase === 'section' ? attempt.secondsRemaining : 0)
    setBreakRemaining(attempt.phase === 'break' ? attempt.secondsRemaining : 0)
    if (shouldSyncNow) {
      setResumeSyncNonce((value) => value + 1)
    }
  }, [])

  const syncProgress = React.useCallback(
    async (options?: { keepalive?: boolean }): Promise<void> => {
      const currentAttemptId = attemptIdRef.current
      if (!currentAttemptId || !startedRef.current || hasResultRef.current || phaseRef.current !== 'section') return
      if (localUpdatedAtRef.current <= lastSyncedAtRef.current) return
      if (syncPromiseRef.current) return

      const snapshotAnswers = answersRef.current
      const snapshotQuestionIndex = questionIndexRef.current
      const snapshotUpdatedAt = localUpdatedAtRef.current

      let run: Promise<void> | null = null
      run = (async () => {
        setSyncStatus('unsynced')
        try {
          const response = await fetch(`/api/tryouts/${exam.slug}/attempt`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              attemptId: currentAttemptId,
              answers: snapshotAnswers,
              currentQuestionIndex: snapshotQuestionIndex,
            }),
            keepalive: options?.keepalive ?? false,
          })
          const body = await response.json().catch(() => null)
          if (response.status === 429 || !response.ok) {
            // Jangan ulang langsung; jawaban tetap aman di localStorage untuk siklus berikutnya.
            setSyncStatus('offline')
            return
          }
          if ((body?.status === 'completed' || body?.attempt?.status === 'completed') && body?.attempt) {
            if (typeof window !== 'undefined') {
              clearLocalAttempt(window.localStorage, currentAttemptId)
            }
            lastSyncedAtRef.current = snapshotUpdatedAt
            setSyncStatus('saved')
            applyAttempt(body.attempt)
            return
          }
          if (attemptIdRef.current === currentAttemptId) {
            lastSyncedAtRef.current = Math.max(lastSyncedAtRef.current, snapshotUpdatedAt)
            const stillUnsynced = localUpdatedAtRef.current > lastSyncedAtRef.current
            if (typeof window !== 'undefined') {
              writeLocalAttempt(window.localStorage, {
                attemptId: currentAttemptId,
                answers: stillUnsynced ? answersRef.current : snapshotAnswers,
                questionIndex: stillUnsynced ? questionIndexRef.current : snapshotQuestionIndex,
                updatedAt: stillUnsynced ? localUpdatedAtRef.current : snapshotUpdatedAt,
                lastSyncedAt: lastSyncedAtRef.current,
              })
            }
            setSyncStatus(stillUnsynced ? 'unsynced' : 'saved')
          }
        } catch {
          setSyncStatus('offline')
        } finally {
          if (syncPromiseRef.current === run) {
            syncPromiseRef.current = null
          }
        }
      })()

      syncPromiseRef.current = run
      await run
    },
    [applyAttempt, exam.slug],
  )

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      pruneStaleLocalAttempts(window.localStorage)
    }
    if (initialAttempt) applyAttempt(initialAttempt)
  }, [applyAttempt, initialAttempt])

  React.useEffect(() => {
    if (resumeSyncNonce > 0) {
      void syncProgress()
    }
  }, [resumeSyncNonce, syncProgress])

  const submit = React.useCallback(async () => {
    const currentAttemptId = attemptIdRef.current
    if (!currentAttemptId) return
    if (submittedRef.current) return
    submittedRef.current = true
    submittingRef.current = true
    setSubmitting(true)
    setConfirmFinish(false)
    setConfirmSectionFinish(false)
    setError(null)
    try {
      // Pastikan autosave yang sedang berjalan selesai lebih dulu agar tidak balapan dengan submit.
      // Payload submit sudah membawa seluruh `answersRef.current`, sehingga jawaban <10 detik terakhir ikut ternilai.
      if (syncPromiseRef.current) await syncPromiseRef.current
      if (hasResultRef.current) return
      const response = await fetch(`/api/tryouts/${exam.slug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: currentAttemptId, answers: answersRef.current }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Jawaban belum dapat dinilai.')
      if (typeof window !== 'undefined') {
        clearLocalAttempt(window.localStorage, currentAttemptId)
      }
      localUpdatedAtRef.current = 0
      lastSyncedAtRef.current = 0
      setSyncStatus('saved')
      if (body.attempt) applyAttempt(body.attempt)
      else {
        hasResultRef.current = true
        setOtherTabDetected(false)
        setResult(body.result)
      }
    } catch (cause) {
      submittedRef.current = false
      setError(cause instanceof Error ? cause.message : 'Jawaban belum dapat dinilai.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }, [applyAttempt, exam.slug])

  const transition = React.useCallback(async (action: 'finish_section' | 'skip_break') => {
    const currentAttemptId = attemptIdRef.current
    if (!currentAttemptId || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setConfirmSectionFinish(false)
    setConfirmSkipBreak(false)
    setError(null)
    try {
      if (syncPromiseRef.current) await syncPromiseRef.current
      if (hasResultRef.current) return
      const response = await fetch(`/api/tryouts/${exam.slug}/attempt`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          attemptId: currentAttemptId,
          answers: answersRef.current,
          currentQuestionIndex: questionIndexRef.current,
          action,
          phase: phaseRef.current,
          sectionIndex,
        }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Section belum dapat diselesaikan.')
      if (typeof window !== 'undefined') {
        clearLocalAttempt(window.localStorage, currentAttemptId)
      }
      localUpdatedAtRef.current = 0
      lastSyncedAtRef.current = 0
      setSyncStatus('saved')
      applyAttempt(body.attempt)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Section belum dapat diselesaikan.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }, [applyAttempt, exam.slug, sectionIndex])

  const finishCurrentSection = React.useCallback(() => {
    if (sectionIndex >= activeSections.length - 1) void submit()
    else void transition('finish_section')
  }, [activeSections.length, sectionIndex, submit, transition])

  const startNextSection = React.useCallback(() => {
    void transition('skip_break')
  }, [transition])

  React.useEffect(() => {
    if (!started || result || submitting) return
    const transitionKey = `${attemptId ?? 'none'}:${phase}:${sectionIndex}`
    if (phase === 'break') {
      if (breakRemaining <= 0) {
        if (timerTransitionRef.current === transitionKey) return
        timerTransitionRef.current = transitionKey
        startNextSection()
        return
      }
      const timer = window.setInterval(() => setBreakRemaining((value) => Math.max(0, value - 1)), 1000)
      return () => window.clearInterval(timer)
    }
    if (remaining <= 0) {
      if (timerTransitionRef.current === transitionKey) return
      timerTransitionRef.current = transitionKey
      finishCurrentSection()
      return
    }
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [attemptId, breakRemaining, finishCurrentSection, phase, remaining, result, sectionIndex, startNextSection, started, submitting])

  React.useEffect(() => {
    if (!started || !attemptId || phase !== 'section' || result) return
    const interval = window.setInterval(() => {
      if (localUpdatedAtRef.current > lastSyncedAtRef.current && !submittingRef.current) {
        void syncProgress()
      }
    }, 10_000)
    return () => window.clearInterval(interval)
  }, [attemptId, phase, result, started, syncProgress])

  React.useEffect(() => {
    if (typeof window === 'undefined' || !started || !attemptId || phase !== 'section' || result) return
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !submittingRef.current) {
        void syncProgress({ keepalive: true })
      }
    }
    const handlePageHide = () => {
      if (!submittingRef.current) {
        void syncProgress({ keepalive: true })
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [attemptId, phase, result, started, syncProgress])

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined' || !started || !attemptId || result) {
      setOtherTabDetected(false)
      return
    }
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(`tryout:${attemptId}`)
      channel.onmessage = (event) => {
        const msgType = (event.data as { type?: string } | null)?.type
        if (msgType === 'ping') {
          setOtherTabDetected(true)
          channel?.postMessage({ type: 'pong' })
        } else if (msgType === 'pong') {
          setOtherTabDetected(true)
        } else if (msgType === 'closed') {
          setOtherTabDetected(false)
        }
      }
      channel.postMessage({ type: 'ping' })
    } catch {
      return
    }
    return () => {
      try {
        channel?.postMessage({ type: 'closed' })
        channel?.close()
      } catch {
        // Abaikan error BroadcastChannel saat menutup tab
      }
    }
  }, [attemptId, result, started])

  function handleSelectAnswer(questionId: string, optionId: string) {
    const nextAnswers = { ...answersRef.current, [questionId]: optionId }
    const now = Date.now()
    answersRef.current = nextAnswers
    localUpdatedAtRef.current = now
    setAnswers(nextAnswers)
    setSyncStatus('unsynced')
    if (typeof window !== 'undefined' && attemptIdRef.current) {
      writeLocalAttempt(window.localStorage, {
        attemptId: attemptIdRef.current,
        answers: nextAnswers,
        questionIndex: questionIndexRef.current,
        updatedAt: now,
        lastSyncedAt: lastSyncedAtRef.current,
      })
    }
  }

  function handleChangeQuestionIndex(nextIndex: number) {
    const clamped = Math.max(0, Math.min(sectionQuestions.length - 1, nextIndex))
    questionIndexRef.current = clamped
    setQuestionIndex(clamped)
    if (typeof window !== 'undefined' && attemptIdRef.current && localUpdatedAtRef.current > lastSyncedAtRef.current) {
      writeLocalAttempt(window.localStorage, {
        attemptId: attemptIdRef.current,
        answers: answersRef.current,
        questionIndex: clamped,
        updatedAt: localUpdatedAtRef.current,
        lastSyncedAt: lastSyncedAtRef.current,
      })
    }
  }

  async function startExam() {
    submittingRef.current = true
    setSubmitting(true)
    setError(null)
    try {
      const response = await fetch(`/api/tryouts/${exam.slug}/attempt`, { method: 'POST' })
      const body = await response.json().catch(() => null)
      if (!response.ok) throw new Error(body?.error ?? 'Tryout belum dapat dimulai.')
      submittedRef.current = false
      applyAttempt(body.attempt)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tryout belum dapat dimulai.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function reset() {
    submittedRef.current = false
    timerTransitionRef.current = null
    attemptIdRef.current = null
    startedRef.current = false
    hasResultRef.current = false
    phaseRef.current = 'section'
    answersRef.current = {}
    questionIndexRef.current = 0
    localUpdatedAtRef.current = 0
    lastSyncedAtRef.current = 0
    syncPromiseRef.current = null
    setStarted(false)
    setAttemptId(null)
    setAttemptNumber(null)
    setAttemptSections(null)
    setAttemptSectionless(null)
    setIsRanked(false)
    setReviewLocked(false)
    setReviewOpensAt(null)
    setSimulationPhase(getSimulationPhase({
      mode: exam.mode,
      simulationOpensAt: exam.simulationOpensAt,
      simulationClosesAt: exam.simulationClosesAt,
    }))
    setPhase('section')
    setSectionIndex(0)
    setQuestionIndex(0)
    setAnswers({})
    setRemaining(exam.sections[0]!.durationMinutes * 60)
    setBreakRemaining(0)
    setResult(null)
    setError(null)
    setConfirmFinish(false)
    setConfirmSectionFinish(false)
    setConfirmSkipBreak(false)
    setSyncStatus('saved')
    setOtherTabDetected(false)
    setReviewMarkedDone(false)
    setReviewDoneFeedback(null)
  }

  if (!started) return <section className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 shadow-[0_12px_40px_rgba(42,79,132,.06)] sm:p-9">
    <div className="flex items-start gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[color:var(--hx-eaf3ff)] text-brand-600"><ShieldCheck className="h-7 w-7" /></span><div><h2 className="text-2xl font-extrabold">Sebelum mulai</h2><p className="mt-2 leading-7 text-[color:var(--hx-607596)]">{exam.instructions}</p></div></div>
    {exam.mode === 'simulation' && exam.simulationOpensAt && exam.simulationClosesAt && (
      <div className="mt-5 rounded-2xl border border-[color:var(--hx-cfe0f6)] bg-[color:var(--hx-f4f8ff)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand-700">
            <CalendarClock className="h-4 w-4" />
            <span>
              Mode Simulasi · {simulationPhase === 'upcoming' ? 'Belum Dibuka' : simulationPhase === 'open' ? 'Sedang Berlangsung' : 'Periode Selesai (Mode Latihan)'}
            </span>
          </div>
          <Link href={`/dashboard/tryout/${exam.slug}/peringkat`} className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[color:var(--hx-1764ee)] hover:underline">
            <Trophy className="h-3.5 w-3.5" />
            Lihat peringkat simulasi
          </Link>
        </div>
        <p className="mt-2 text-sm font-semibold text-[color:var(--hx-20375c)]">
          Jadwal: {formatWibDateTime(exam.simulationOpensAt)} – {formatWibDateTime(exam.simulationClosesAt)}
        </p>
        <p className="mt-1 text-xs leading-5 text-[color:var(--hx-526987)]">
          {simulationPhase === 'upcoming'
            ? `Simulasi dibuka pada ${formatWibDateTime(exam.simulationOpensAt)}. Kamu hanya mendapat 1 kesempatan selama periode simulasi dan pembahasan dibuka setelah periode berakhir.`
            : simulationPhase === 'open'
              ? 'Percobaan pada periode ini hanya 1 kali per peserta, skor langsung tampil, dan pembahasan dibuka setelah simulasi ditutup.'
              : 'Periode simulasi telah ditutup. Percobaan baru sekarang berlaku sebagai latihan (tidak masuk leaderboard).'}
        </p>
      </div>
    )}
    <div className="mt-7 grid gap-3 sm:grid-cols-4"><div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Jumlah soal</p><p className="mt-1 text-xl font-extrabold">{exam.questionCount}</p></div><div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Durasi pengerjaan</p><p className="mt-1 text-xl font-extrabold">{exam.durationMinutes} menit</p></div>{exam.scoringConfig?.profile === 'skd_cpns' ? (skdPackageMeta?.packageType === 'topic' ? <div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Materi diujikan</p><p className="mt-1 text-sm font-extrabold leading-5 text-[color:var(--hx-20375c)]">{skdPackageMeta.topics.map((t) => t.toUpperCase()).join(' · ') || 'SKD'}</p></div> : <div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Ambang per subtes</p><p className="mt-1 text-sm font-extrabold leading-5 text-[color:var(--hx-20375c)]">{exam.scoringConfig.thresholds.map((t) => `${t.topicSlug.toUpperCase()}: ${t.passingScore}`).join(' · ')}</p>{exam.scoringConfig.totalPassingScore != null && <p className="mt-1 text-[11px] font-semibold text-[color:var(--hx-607596)]">Kumulatif min. {exam.scoringConfig.totalPassingScore}</p>}</div>) : <div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Nilai acuan</p><p className="mt-1 text-xl font-extrabold">{exam.passingScore}/100</p></div>}<div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4"><p className="text-xs text-[color:var(--hx-7184a1)]">Kesempatan</p><p className="mt-1 text-xl font-extrabold">{exam.mode === 'simulation' && (simulationPhase === 'upcoming' || simulationPhase === 'open') ? '1 kali (Simulasi)' : exam.attemptLimit === null ? 'Tanpa batas' : `${exam.attemptLimit} kali`}</p></div></div>
    {!exam.sectionless && <div className="mt-5 overflow-hidden rounded-2xl border border-[color:var(--hx-dce8f7)]"><div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-[color:var(--hx-f6f9fe)] px-4 py-3 text-xs font-extrabold uppercase tracking-[.08em] text-[color:var(--hx-607596)]"><span>Section</span><span>Durasi</span><span>Jeda</span></div>{exam.sections.map((section, index) => <div key={section.id} className="grid grid-cols-[1fr_auto_auto] gap-3 border-t border-[color:var(--hx-e7eef8)] px-4 py-3 text-sm"><span className="font-bold text-[color:var(--hx-20375c)]">{index + 1}. {section.title}</span><span className="text-[color:var(--hx-607596)]">{section.durationMinutes} menit</span><span className="min-w-16 text-right text-[color:var(--hx-607596)]">{index === exam.sections.length - 1 || section.breakDurationMinutes === 0 ? '—' : `${section.breakDurationMinutes} menit`}</span></div>)}</div>}
    <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">{exam.sectionless ? "Satu timer berlaku untuk seluruh soal. Urutannya tetap sama jika percobaan ini dilanjutkan." : "Timer berjalan terpisah untuk setiap section. Setelah section berakhir, jawabannya dikunci. Jeda dapat dilewati setelah konfirmasi."}</div>
    {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    <button onClick={() => void startExam()} disabled={submitting || simulationPhase === 'upcoming'} className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-bold text-white disabled:opacity-60">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Mulai atau Lanjutkan Tryout <ArrowRight className="h-4 w-4" /></button>
  </section>

  if (result) return <section className="space-y-6">
    <div className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-7 text-center shadow-sm sm:p-10"><span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${result.passed === true ? 'bg-emerald-50 text-emerald-600' : result.passed === false ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>{result.passed === true ? <CheckCircle2 className="h-9 w-9" /> : <Flag className="h-8 w-8" />}</span><p className="mt-5 text-sm font-bold uppercase tracking-[.15em] text-[color:var(--hx-607596)]">Hasil {isRanked ? 'simulasi' : 'percobaan'} {attemptNumber ?? ''}</p><p className="mt-2 text-6xl font-extrabold text-[color:var(--hx-091b4a)]">{result.points != null ? `${result.points}/${result.maxPoints}` : result.score ?? 'Profil'}</p><p className="mt-2 font-bold text-[color:var(--hx-405778)]">{result.points != null ? `Total poin dari ${result.total} soal · ${result.unanswered} tidak dijawab` : result.score === null ? `${result.total - result.unanswered} dari ${result.total} pernyataan dijawab` : `${result.correct} jawaban objektif benar · ${result.unanswered} tidak dijawab`}</p><p className="mt-3 text-sm text-[color:var(--hx-7184a1)]">{result.passed === null ? (result.points != null ? 'Latihan per materi menampilkan poin tanpa status lulus.' : 'Inventori kepribadian tidak memakai status lulus atau gagal.') : result.points != null ? (result.topics && result.topics.length === (exam.scoringConfig?.thresholds.length ?? 0) ? (result.topics.every((t) => t.passed === true) && !result.passed ? 'Belum mencapai ambang kumulatif total.' : result.passed ? 'Semua subtes mencapai ambang batas.' : 'Ada subtes yang belum mencapai ambang batas.') : 'Lihat rincian poin per subtes di bawah.') : result.passed ? `Mencapai nilai acuan ${result.passingScore}.` : `Belum mencapai nilai acuan ${result.passingScore}.`} · {isRanked && simulationPhase === 'open' ? 'Simulasi hanya dapat dikerjakan 1 kali selama periode.' : remainingAttempts === null ? 'Dapat diulang tanpa batas.' : `Tersisa ${remainingAttempts} kesempatan.`}</p><div className="mt-7 flex flex-wrap justify-center gap-3">{(!isRanked || simulationPhase === 'closed' || simulationPhase === 'practice') && (remainingAttempts === null || remainingAttempts > 0) && <button onClick={reset} className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-5 py-3 font-bold text-white"><RotateCcw className="h-4 w-4" />Coba lagi</button>}{exam.mode === 'simulation' && <Link href={`/dashboard/tryout/${exam.slug}/peringkat`} className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--hx-1764ee)] bg-[color:var(--hx-eef5ff)] px-5 py-3 font-bold text-[color:var(--hx-1764ee)] hover:bg-[color:var(--hx-e1eeff)]"><Trophy className="h-4 w-4" />Lihat Peringkat</Link>}<Link href={backHref} className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--hx-cbdaf0)] px-5 py-3 font-bold text-[color:var(--hx-173d70)]">Tryout lainnya</Link></div></div>
    {!sectionless && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{result.sections.map((section) => <article key={section.id} className="rounded-2xl border border-[color:var(--hx-dce8f8)] bg-white p-5"><p className="font-extrabold">{section.title}</p><p className="mt-3 text-3xl font-extrabold text-brand-600">{section.score ?? 'Profil'}</p><p className="mt-1 text-sm text-[color:var(--hx-7184a1)]">{section.score === null ? 'Tidak dinilai benar atau salah' : `${section.correct}/${section.total} jawaban objektif benar`}</p></article>)}</div>}
    {result.topics && result.topics.length > 0 && !isSkd && (
      <div className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold">Rincian per materi</h2>
        <p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">Rincian capaian nilai berdasarkan materi tes.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {result.topics.map((topic) => (
            <div key={topic.topicSlug} className="rounded-2xl bg-[color:var(--hx-f6f9fe)] p-5 border border-[color:var(--hx-e5eef9)]">
              <p className="font-extrabold uppercase text-[color:var(--hx-20375c)]">{topic.topicSlug}</p>
              <p className="mt-2 text-3xl font-extrabold text-brand-600">{topic.score != null ? `${topic.score}%` : `${topic.points}/${topic.maxPoints}`}</p>
              <p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">{(topic.correct ?? 0)} benar dari {(topic.total ?? 0)} soal</p>
            </div>
          ))}
        </div>
      </div>
    )}
    {result.topics && result.topics.length > 0 && isSkd && (() => {
      const hasSkdThresholds = result.passed !== null && result.topics.some((t) => t.passed != null && t.passingScore != null)
      return (
        <div className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-extrabold">{hasSkdThresholds ? 'Rincian per subtes' : 'Rincian per materi'}</h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--hx-607596)]">
            {hasSkdThresholds
              ? `Lulus SKD = setiap subtes mencapai ambangnya sendiri${exam.scoringConfig?.totalPassingScore != null ? ` dan kumulatif minimal ${exam.scoringConfig.totalPassingScore} poin` : ''}. Total poin: ${result.points}/${result.maxPoints}.`
              : `Total poin: ${result.points}/${result.maxPoints}. Latihan per materi tidak memakai ambang lulus.`}
          </p>
          <div className="mt-5 space-y-3">
            {result.topics.map((topic) => (
              <div key={topic.topicSlug} className="rounded-2xl bg-[color:var(--hx-f6f9fe)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-extrabold uppercase">{topic.topicSlug}</p>
                  {topic.passed != null && (
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${topic.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {topic.passed ? 'LOLOS' : 'BELUM'}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-2xl font-extrabold text-brand-600">{topic.points}/{topic.maxPoints}</p>
                {topic.passingScore != null && (
                  <p className="mt-1 text-xs text-[color:var(--hx-7184a1)]">Ambang: {topic.passingScore} poin</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )
    })()}
    {hasSubtopics && subtopicInsights && selectedInsightTopic && (
      <div className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hx-edf2f8)] pb-4">
          <div>
            <h2 className="text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Peta Kemampuan</h2>
            <p className="mt-1 text-sm text-[color:var(--hx-607596)]">Analisis penguasaan sub-materi SKD (diurutkan otomatis dari yang terlemah)</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-f8fbff)] p-1">
            {subtopicInsights.topics.map((t) => (
              <button
                key={t.topicSlug}
                type="button"
                onClick={() => setActiveInsightTopic(t.topicSlug)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  selectedInsightTopic.topicSlug === t.topicSlug
                    ? 'bg-[color:var(--hx-1764ee)] text-white shadow-sm'
                    : 'text-[color:var(--hx-506c92)] hover:text-[color:var(--hx-173052)]'
                }`}
              >
                {t.topicSlug.toUpperCase()}
                {t.passed !== null && (
                  !t.passed ? (
                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                      Belum
                    </span>
                  ) : (
                    <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                      Lolos
                    </span>
                  )
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[color:var(--hx-f6f9fe)] p-4 text-sm">
          <div className="font-extrabold text-[color:var(--hx-20375c)]">
            {selectedInsightTopic.topicName} · {selectedInsightTopic.points}/{selectedInsightTopic.maxPoints} poin
            {selectedInsightTopic.passed !== null && selectedInsightTopic.passingScore !== null && (
              <span className={`ml-2.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${selectedInsightTopic.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                {selectedInsightTopic.passed ? 'Lolos ambang' : `Belum lolos (ambang ${selectedInsightTopic.passingScore})`}
              </span>
            )}
          </div>
          {selectedInsightTopic.unansweredCount > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-800">
              Ada {selectedInsightTopic.unansweredCount} soal kosong. SKD tidak memakai nilai minus — soal kosong adalah poin yang terbuang percuma!
            </div>
          )}
        </div>

        <div className="mt-6 space-y-3.5">
          {selectedInsightTopic.barItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-[color:var(--hx-7184a1)]">Tidak ada data sub-materi pada bagian ini.</p>
          ) : (
            selectedInsightTopic.barItems.map((item) => (
              <div
                key={item.subtopicSlug}
                className="rounded-xl border border-[color:var(--hx-e5edf8)] bg-[color:var(--hx-fbfdff)] p-4 transition-all hover:border-[color:var(--hx-cbdaf0)]"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[color:var(--hx-173052)]">{item.displayLabel}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        item.status === 'Perlu dilatih'
                          ? 'bg-rose-50 text-rose-700'
                          : item.status === 'Kuat'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[color:var(--hx-526987)]">
                      {item.topicSlug === 'tkp'
                        ? `${item.displayValue} · ${item.points}/${item.maxPoints} poin`
                        : `${item.correct}/${item.total} benar`}
                      {item.unanswered > 0 && (
                        <span className="ml-1 font-bold text-rose-600">· {item.unanswered} kosong</span>
                      )}
                    </span>
                    {!reviewLocked && (
                      <button
                        type="button"
                        onClick={() => handleFilterReviewToSubtopic(selectedInsightTopic.topicSlug, item.subtopicSlug)}
                        className="rounded-lg border border-[color:var(--hx-cbdaf0)] bg-white px-2.5 py-1 text-xs font-bold text-[color:var(--hx-1764ee)] transition-colors hover:bg-[color:var(--hx-edf4ff)]"
                      >
                        Tinjau
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[color:var(--hx-e6eff9)]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${item.colorClass}`}
                    style={{ width: `${Math.max(4, Math.min(100, item.percentage))}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )}
    <div id="pembahasan" ref={reviewSectionRef} className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hx-edf2f8)] pb-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[color:var(--hx-091b4a)]">Pembahasan jawaban</h2>
          {isSkd && !reviewLocked && (
            <p className="mt-1 text-xs text-[color:var(--hx-607ca7)]">
              Menampilkan {filteredReviews.length} dari {orderedReviews.length} soal
            </p>
          )}
        </div>
        {!reviewLocked && (
          <div className="flex flex-wrap items-center gap-2">
            {attemptId && (
              reviewMarkedDone ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Selesai direview
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleMarkReviewDone()}
                  disabled={markingReviewDone}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
                >
                  {markingReviewDone ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Tandai Selesai Review
                </button>
              )
            )}
            <label className="flex cursor-pointer items-center gap-1.5 select-none rounded-lg border border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-f8fbff)] px-2.5 py-1 text-xs font-bold text-[color:var(--hx-20375c)] hover:bg-[color:var(--hx-edf4ff)]">
              <input
                type="checkbox"
                checked={reviewOnlyWrong}
                onChange={(e) => setReviewOnlyWrong(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[color:var(--hx-cddbf0)] text-[color:var(--hx-1764ee)] focus:ring-0"
              />
              Hanya yang salah
            </label>
            {isSkd && (() => {
              const availableTopicSlugs: Array<'twk' | 'tiu' | 'tkp'> = (() => {
                const fromResult = result?.topics
                  ?.map((t) => t.topicSlug)
                  .filter((slug): slug is 'twk' | 'tiu' | 'tkp' => slug === 'twk' || slug === 'tiu' || slug === 'tkp')
                if (fromResult && fromResult.length > 0) return fromResult
                if (skdPackageMeta && skdPackageMeta.topics.length > 0) return skdPackageMeta.topics
                return ['twk', 'tiu', 'tkp']
              })()
              const activeSubtopics = reviewTopicFilter !== 'all'
                ? getSubtopicsByTopic(reviewTopicFilter)
                : availableTopicSlugs.length === 1
                  ? getSubtopicsByTopic(availableTopicSlugs[0]!)
                  : SKD_SUBTOPICS.filter((sub) => availableTopicSlugs.includes(sub.topicSlug))
              return (
                <>
                  {availableTopicSlugs.length > 1 && (
                    <select
                      value={reviewTopicFilter}
                      onChange={(e) => {
                        const val = e.target.value as 'all' | 'twk' | 'tiu' | 'tkp'
                        setReviewTopicFilter(val)
                        setReviewSubtopicFilter('all')
                      }}
                      className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs font-bold text-[color:var(--hx-20375c)]"
                    >
                      <option value="all">Semua Materi</option>
                      {availableTopicSlugs.map((slug) => (
                        <option key={slug} value={slug}>
                          {slug.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={reviewSubtopicFilter}
                    onChange={(e) => setReviewSubtopicFilter(e.target.value)}
                    className="rounded-lg border border-[color:var(--hx-cddbf0)] bg-white px-2.5 py-1 text-xs text-[color:var(--hx-20375c)]"
                  >
                    <option value="all">Semua Sub-materi</option>
                    <option value="__unlabeled__">Tanpa Sub-materi</option>
                    {activeSubtopics.map((sub) => (
                      <option key={sub.slug} value={sub.slug}>
                        {sub.groupName ? `${sub.groupName} – ${sub.name}` : sub.name}
                      </option>
                    ))}
                  </select>
                </>
              )
            })()}
          </div>
        )}
      </div>
      {reviewLocked ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/75 p-6 text-center">
          <LockKeyhole className="mx-auto h-7 w-7 text-amber-700" />
          <p className="mt-3 text-sm font-bold text-amber-900">
            Pembahasan dibuka setelah simulasi ditutup pada {formatWibDateTime(reviewOpensAt ?? exam.simulationClosesAt ?? '')}.
          </p>
          <p className="mt-1.5 text-xs text-amber-800">
            Kunci jawaban dan pembahasan baru dapat diakses setelah periode simulasi berakhir agar pelaksanaan tetap adil untuk seluruh peserta.
          </p>
        </div>
      ) : (
        <>
          {reviewDoneFeedback && (
            <p
              role="status"
              className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                reviewMarkedDone
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {reviewDoneFeedback}
            </p>
          )}
          <div className="mt-6 space-y-4">
            {filteredReviews.length === 0 ? (
              <p className="py-6 text-center text-sm text-[color:var(--hx-7184a1)]">Tidak ada soal yang cocok dengan filter yang dipilih.</p>
            ) : (
              filteredReviews.map((review, index) => (
                <details key={review.questionId} className="rounded-2xl border border-[color:var(--hx-e0e9f5)] p-5">
                  <summary className="flex cursor-pointer list-none items-start gap-3 font-normal">
                    <span className={`mt-0.5 ${review.isCorrect === true ? 'text-emerald-600' : review.isCorrect === false ? 'text-red-500' : 'text-blue-500'}`}>
                      {review.isCorrect === true ? <CheckCircle2 className="h-5 w-5" /> : review.isCorrect === false ? <XCircle className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0">
                      <span className="mr-1">{index + 1}.</span>
                      {review.subtopicSlug && (
                        <span className="mr-2 inline-block rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-700">
                          {findSubtopic(review.subtopicSlug)?.name || review.subtopicSlug}
                        </span>
                      )}
                      <TryoutFormattedText text={review.prompt} />
                    </div>
                  </summary>
                  <div className="mt-4 space-y-3 pl-8 text-sm leading-6 text-[color:var(--hx-526987)]">
                    {review.questionImageUrl && <Image src={review.questionImageUrl} alt={`Gambar soal ${index + 1}`} width={960} height={640} unoptimized className="max-h-80 w-full rounded-xl border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}
                    <TryoutReviewOptions review={review} />
                    {review.questionType === 'weighted_choice' && <p><strong>Nilai pilihan:</strong> {review.scoreAwarded} dari maksimum {review.maxScore}</p>}
                    <div className="rounded-xl bg-[color:var(--hx-f6f9fe)] p-4">
                      <div>
                        <p className="font-bold">Pembahasan:</p>
                        <TryoutFormattedText text={review.explanation} justify />
                      </div>
                      {review.explanationImageUrl && <Image src={review.explanationImageUrl} alt={`Gambar pembahasan soal ${index + 1}`} width={960} height={640} unoptimized className="mt-3 max-h-80 w-full rounded-lg border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}
                    </div>
                  </div>
                </details>
              ))
            )}
          </div>
        </>
      )}
    </div>
  </section>

  if (phase === 'break') return <section className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-7 text-center shadow-[0_14px_44px_rgba(42,79,132,.08)] sm:p-12">
    {otherTabDetected && (
      <div role="status" className="mb-6 flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs font-semibold text-amber-900">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>Tryout ini sedang dibuka di tab lain. Tutup salah satu supaya jawaban tidak tertimpa.</span>
      </div>
    )}
    <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[color:var(--hx-eef5ff)] text-[color:var(--hx-1764ee)] ring-8 ring-[color:var(--hx-f6f9ff)]"><CirclePause className="h-10 w-10" /></span>
    <p className="mt-7 text-xs font-extrabold uppercase tracking-[.16em] text-[color:var(--hx-607596)]">Jeda antar-section</p>
    <h2 className="mt-3 text-3xl font-extrabold tracking-[-.03em] text-[color:var(--hx-091b4a)]">Bersiap untuk {nextSection?.title}</h2>
    <p className="mx-auto mt-3 max-w-xl leading-7 text-[color:var(--hx-607596)]">Section {currentSection.title} sudah selesai dan dikunci. Timer section berikutnya belum berjalan.</p>
    <div className="mx-auto mt-7 w-fit rounded-2xl bg-[color:var(--hx-f4f8ff)] px-8 py-5"><p className="text-xs font-bold text-[color:var(--hx-7184a1)]">Jeda tersisa</p><p className="mt-1 font-mono text-5xl font-extrabold text-[color:var(--hx-1764ee)]">{formatTimer(breakRemaining)}</p></div>
    <button type="button" onClick={() => setConfirmSkipBreak(true)} className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-6 font-bold text-white">Lewati Jeda <ArrowRight className="h-4 w-4" /></button>
    <ConfirmationDialog open={confirmSkipBreak} variant="warning" title="Lewati jeda dan mulai sekarang?" description={`Timer ${nextSection?.title ?? 'section berikutnya'} akan langsung berjalan setelah kamu mengonfirmasi.`} confirmLabel="Ya, Mulai Sekarang" cancelLabel="Lanjutkan Jeda" details={<p>Sisa jeda: <strong>{formatTimer(breakRemaining)}</strong></p>} onCancel={() => setConfirmSkipBreak(false)} onConfirm={startNextSection} />
  </section>

  return <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
    <div className="rounded-[26px] border border-[color:var(--hx-d9e7f8)] bg-white p-6 shadow-sm sm:p-8">
      {otherTabDetected && (
        <div role="status" className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>Tryout ini sedang dibuka di tab lain. Tutup salah satu supaya jawaban tidak tertimpa.</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hx-edf2f8)] pb-5"><div><p className="text-xs font-extrabold uppercase tracking-[.14em] text-brand-600">{sectionless ? 'Tryout' : 'Section '+(sectionIndex + 1)+'/'+activeSections.length+' · '+currentSection.title}</p><p className="mt-1 text-sm text-[color:var(--hx-7184a1)]">Soal {questionIndex + 1} dari {sectionQuestions.length}</p></div><div className="flex flex-wrap items-center gap-2"><span role="status" className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${syncStatus === 'offline' ? 'border-amber-200 bg-amber-50 text-amber-800' : syncStatus === 'unsynced' ? 'border-[color:var(--hx-cddbf0)] bg-[color:var(--hx-eef5ff)] text-brand-700' : 'border-line bg-[color:var(--hx-f6f9fe)] text-muted'}`}>{syncStatus === 'offline' ? <WifiOff className="h-3.5 w-3.5" /> : syncStatus === 'unsynced' ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}{syncStatus === 'offline' ? 'Offline, jawaban aman di perangkat ini' : syncStatus === 'unsynced' ? 'Menyimpan…' : 'Tersimpan'}</span><span className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 font-extrabold ${remaining < 60 ? 'bg-red-50 text-red-700' : 'bg-[color:var(--hx-eef5ff)] text-brand-600'}`}><Clock3 className="h-4 w-4" />{formatTimer(remaining)}</span></div></div>
      <div className="mt-7 text-xl font-normal leading-8 sm:text-2xl"><TryoutFormattedText text={question.prompt} /></div>
      {question.questionImageUrl && <Image src={question.questionImageUrl} alt={`Gambar untuk soal ${questionIndex + 1}`} width={960} height={640} unoptimized priority={sectionIndex === 0 && questionIndex === 0} className="mt-5 max-h-[420px] w-full rounded-2xl border border-[color:var(--hx-dce7f5)] bg-white object-contain" />}
      <div className="mt-6 space-y-3">{question.options.map((option, index) => <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${answers[question.id] === option.id ? 'border-brand-600 bg-[color:var(--hx-edf4ff)]' : 'border-[color:var(--hx-dce7f5)] hover:border-[color:var(--hx-9dbcf2)]'}`}><input type="radio" name={question.id} checked={answers[question.id] === option.id} onChange={() => handleSelectAnswer(question.id, option.id)} className="mt-1" /><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-xs font-extrabold text-brand-600">{String.fromCharCode(65 + index)}</span><div className="min-w-0 pt-0.5 font-normal leading-6 text-[color:var(--hx-304967)]"><TryoutFormattedText text={option.label} /></div></label>)}</div>
      {error && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-7 flex items-center justify-between gap-3 border-t border-[color:var(--hx-edf2f8)] pt-5"><button onClick={() => handleChangeQuestionIndex(questionIndex - 1)} disabled={questionIndex === 0} className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--hx-cddbf0)] px-4 py-3 font-bold text-[color:var(--hx-173d70)] disabled:opacity-40"><ArrowLeft className="h-4 w-4" />Sebelumnya</button>{questionIndex < sectionQuestions.length - 1 ? <button onClick={() => handleChangeQuestionIndex(questionIndex + 1)} className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-5 py-3 font-bold text-white">Berikutnya <ArrowRight className="h-4 w-4" /></button> : sectionIndex < activeSections.length - 1 ? <button onClick={() => setConfirmSectionFinish(true)} className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--hx-1764ee)] px-5 py-3 font-bold text-white"><Flag className="h-4 w-4" />Akhiri Section</button> : <button onClick={() => setConfirmFinish(true)} disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}Selesai</button>}</div>
    </div>
    <aside className="rounded-2xl border border-[color:var(--hx-d9e7f8)] bg-white p-5 lg:sticky lg:top-24">
      <div className="flex items-center justify-between">
        <p className="font-extrabold">{sectionless ? 'Navigasi soal' : 'Navigasi section'}</p>
        <span className="text-xs font-bold text-[color:var(--hx-607596)]">{sectionAnswered}/{sectionQuestions.length}</span>
      </div>
      <div className="mt-4 space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        {navigationGroups.map((group, gIdx) => (
          <div key={group.title ?? gIdx}>
            {group.title && (
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
                  {group.title}
                </span>
                <span className="text-[10px] font-bold text-[color:var(--hx-7184a1)]">
                  Soal {(group.questions[0]?.globalIndex ?? 0) + 1}–{(group.questions[group.questions.length - 1]?.globalIndex ?? 0) + 1}
                </span>
              </div>
            )}
            <div className="grid grid-cols-5 gap-2">
              {group.questions.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleChangeQuestionIndex(item.globalIndex)}
                  className={`aspect-square rounded-lg text-xs font-extrabold transition-all ${
                    item.globalIndex === questionIndex
                      ? 'bg-[color:var(--hx-1764ee)] text-white shadow-sm ring-2 ring-blue-300'
                      : answers[item.id]
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-[color:var(--hx-f1f5fb)] text-[color:var(--hx-607596)] hover:bg-[color:var(--hx-e4ecf7)]'
                  }`}
                >
                  {item.globalIndex + 1}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button onClick={() => sectionIndex < activeSections.length - 1 ? setConfirmSectionFinish(true) : setConfirmFinish(true)} className="mt-5 w-full rounded-xl border border-[color:var(--hx-cddbf0)] px-4 py-3 text-sm font-bold text-[color:var(--hx-173d70)]">{sectionIndex < activeSections.length - 1 ? 'Akhiri section' : 'Kirim jawaban'}</button>
      <p className="mt-3 text-center text-[11px] leading-5 text-[color:var(--hx-8494aa)]">{answered}/{totalQuestions} jawaban terisi. {!sectionless && 'Section yang selesai tidak dapat dibuka kembali.'}</p>
    </aside>
    <ConfirmationDialog open={confirmSectionFinish} variant="warning" title={`Akhiri section ${currentSection.title}?`} description={`${sectionQuestions.length - sectionAnswered} soal di section ini belum dijawab. Setelah dilanjutkan, jawaban section ini tidak dapat diubah.`} confirmLabel="Akhiri & Lanjut" cancelLabel="Periksa Lagi" onCancel={() => setConfirmSectionFinish(false)} onConfirm={finishCurrentSection} />
    <ConfirmationDialog open={confirmFinish} variant="info" title="Kirim jawaban sekarang?" description={(() => { const unansweredCount = totalQuestions - answered; const canRetryHere = !isRanked || simulationPhase === 'closed' || simulationPhase === 'practice'; const afterSubmitNote = canRetryHere ? 'Setelah dinilai, kamu tetap dapat mengulangi tryout dari awal.' : 'Setelah dinilai, jawaban simulasi dikunci dan kamu tidak dapat mengulanginya selama periode simulasi.'; if (exam.scoringConfig?.profile === 'skd_cpns') { const topicStats = new Map<string, { answered: number; total: number }>(); for (const section of orderedSections) { for (const question of section.questions) { const slug = question.topicSlug ?? section.topicSlug ?? ''; const stat = topicStats.get(slug) ?? { answered: 0, total: 0 }; stat.total++; if (answers[question.id]) stat.answered++; topicStats.set(slug, stat); } } const lines = Array.from(topicStats.entries()).map(([slug, stat]) => `${slug.toUpperCase()}: ${stat.total - stat.answered} belum dijawab`); const prefix = skdPackageMeta?.packageType === 'topic' ? ' Per materi: ' : ' Per subtes: '; return `${unansweredCount} soal belum dijawab.${unansweredCount > 0 ? prefix + lines.join(', ') + '.' : ''} Soal kosong bernilai 0 poin. ${afterSubmitNote}`; } return `${unansweredCount} soal belum dijawab. ${afterSubmitNote}`; })() } confirmLabel="Kirim & Lihat Hasil" cancelLabel="Lanjut Mengerjakan" busy={submitting} onCancel={() => setConfirmFinish(false)} onConfirm={submit} />
  </section>
}
