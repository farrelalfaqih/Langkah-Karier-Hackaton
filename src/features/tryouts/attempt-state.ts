import type { TryoutSectionContent } from '../../db/schema/tryouts'

export type AttemptStatus = 'in_progress' | 'completed'
export type AttemptPhase = 'section' | 'break' | 'completed'
export type TransitionPhase = 'section' | 'break'

export type AttemptClockInput = {
  status: AttemptStatus
  phase: AttemptPhase
  sectionIndex: number
  questionIndex: number
  phaseEndsAt: Date
  content: TryoutSectionContent[]
  answers: Record<string, string>
}

export type AttemptClockResult = {
  status: AttemptStatus
  phase: AttemptPhase
  sectionIndex: number
  questionIndex: number
  phaseEndsAt: Date
  answers: Record<string, string>
  changed: boolean
  expired: boolean
}

export type TransitionPosition = {
  phase: TransitionPhase
  sectionIndex: number
}

export type PositionRelation = 'current' | 'stale' | 'invalid'

export type PublicAttemptQuestion = {
  id: string
  prompt: string
  questionImageUrl: string | null
  options: Array<{ id: string; label: string }>
  /** topicSlug untuk agregasi skor SKD per subtes di UI. */
  topicSlug?: string
}

export type PublicAttemptSection = {
  id: string
  title: string
  description: string
  durationMinutes: number
  breakDurationMinutes: number
  questions: PublicAttemptQuestion[]
  /** topicSlug section, sebagai fallback jika soal tidak punya topicSlug. */
  topicSlug?: string
}

/**
 * Membentuk tampilan section dari snapshot attempt. Jangan memakai konten
 * exam live: admin bisa mengubah exam saat attempt masih berjalan.
 */
export function buildAttemptSections(content: TryoutSectionContent[]): PublicAttemptSection[] {
  return content.map((section) => ({
    id: section.id,
    title: section.title,
    description: section.description,
    durationMinutes: section.durationMinutes ?? 30,
    breakDurationMinutes: section.breakDurationMinutes ?? 0,
    topicSlug: section.topicSlug,
    questions: section.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      questionImageUrl: question.questionImageId ? `/api/tryouts/images/${question.questionImageId}` : null,
      options: question.options.map(({ id, label }) => ({ id, label })),
      topicSlug: question.topicSlug,
    })),
  }))
}

export function isSectionlessContent(content: TryoutSectionContent[]) {
  return content.length === 1 && content[0]?.sectionless === true
}

/**
 * Memajukan fase attempt berdasarkan jam server. Ini adalah satu-satunya
 * sumber kebenaran timer: client hanya menampilkan hitungan mundur.
 */
export function normalizeAttemptClock(input: AttemptClockInput, now: Date): AttemptClockResult {
  if (input.status !== 'in_progress') {
    return { ...input, changed: false, expired: false }
  }

  const content = input.content
  let phase = input.phase as TransitionPhase
  let sectionIndex = input.sectionIndex
  let questionIndex = input.questionIndex
  let phaseEndsAt = input.phaseEndsAt
  let changed = false

  while (phaseEndsAt <= now) {
    changed = true
    if (phase === 'section') {
      const section = content[sectionIndex]
      if (!section || sectionIndex >= content.length - 1) {
        return {
          status: 'completed',
          phase: 'completed',
          sectionIndex,
          questionIndex,
          phaseEndsAt: now,
          answers: input.answers,
          changed: true,
          expired: true,
        }
      }
      if ((section.breakDurationMinutes ?? 0) > 0) {
        phase = 'break'
        phaseEndsAt = new Date(phaseEndsAt.getTime() + (section.breakDurationMinutes ?? 0) * 60_000)
      } else {
        sectionIndex += 1
        questionIndex = 0
        phaseEndsAt = new Date(phaseEndsAt.getTime() + (content[sectionIndex]!.durationMinutes ?? 30) * 60_000)
      }
    } else {
      const nextIndex = sectionIndex + 1
      if (nextIndex >= content.length) {
        return {
          status: 'completed',
          phase: 'completed',
          sectionIndex,
          questionIndex,
          phaseEndsAt: now,
          answers: input.answers,
          changed: true,
          expired: true,
        }
      }
      sectionIndex = nextIndex
      questionIndex = 0
      phase = 'section'
      phaseEndsAt = new Date(phaseEndsAt.getTime() + (content[sectionIndex]!.durationMinutes ?? 30) * 60_000)
    }
  }

  return {
    status: 'in_progress',
    phase,
    sectionIndex,
    questionIndex,
    phaseEndsAt,
    answers: input.answers,
    changed,
    expired: changed,
  }
}

/**
 * Menentukan apakah posisi yang dikirim client masih posisi yang sedang aktif.
 * - current: request boleh menerapkan efek transisi.
 * - stale: timer server sudah memajukan fase; jangan terapkan efek lagi.
 * - invalid: posisi tidak masuk akal dan tidak boleh diterima.
 */
export function classifyTransitionPosition(
  request: TransitionPosition,
  actual: { status: AttemptStatus; phase: AttemptPhase; sectionIndex: number },
): PositionRelation {
  if (actual.status === 'completed') return 'stale'
  if (request.sectionIndex < actual.sectionIndex) return 'stale'
  if (request.sectionIndex > actual.sectionIndex) return 'invalid'
  if (request.phase === actual.phase) return 'current'
  // Section berakhir saat timer habis: client masih mengira di section,
  // server sudah memindahkannya ke jeda.
  if (actual.phase === 'break' && request.phase === 'section') return 'stale'
  return 'invalid'
}

/** Menyaring jawaban agar hanya berisi soal dan opsi yang ada di snapshot attempt. */
export function validAnswers(content: TryoutSectionContent[], answers: Record<string, string>) {
  const options = new Map(content.flatMap((section) => section.questions.map((question) => [
    question.id,
    new Set(question.options.map((option) => option.id)),
  ] as const)))
  return Object.fromEntries(Object.entries(answers).filter(([questionId, optionId]) => options.get(questionId)?.has(optionId)))
}

/**
 * Menggabungkan jawaban yang masuk dengan jawaban tersimpan. Hanya jawaban
 * untuk soal di section yang diberikan yang boleh berubah.
 */
export function mergeSectionAnswers(
  stored: Record<string, string>,
  incoming: Record<string, string>,
  section: TryoutSectionContent | undefined,
): Record<string, string> {
  if (!section) return { ...stored }
  const questionIds = new Set(section.questions.map((question) => question.id))
  const next = { ...stored }
  for (const [questionId, optionId] of Object.entries(incoming)) {
    if (questionIds.has(questionId)) next[questionId] = optionId
  }
  return next
}
