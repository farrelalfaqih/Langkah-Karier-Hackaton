import { randomUUID } from 'node:crypto'
import { applyTryoutCategoryToSections, type TryoutTopicOption } from './admin-structure'
import type { TryoutExamInput, TryoutQuestion } from './schema'
import type { SkdPackageType, SkdTopicSlug, TryoutScoringConfig } from '@/db/schema/tryouts'
import {
  computeSkdReadiness,
  isSkdTopicSlug,
  orderSkdTopics,
  resolveSkdPackageType,
  SKD_SHORT_EXPLANATION_MIN_LENGTH,
  SKD_TARGET_COUNTS,
  SKD_TOPIC_LABELS,
  SKD_TOPIC_MIN_QUESTIONS,
  SKD_TOPIC_ORDER,
  validateSkdPublish,
  validateTkpOptionPoints,
  type ReadinessIssue,
  type SkdReadiness,
  type SkdReadinessTopic,
  type SkdValidationIssueCode,
} from './skd-validation'
import { findSubtopic, isValidSubtopicForTopic } from './subtopics'

export {
  computeSkdReadiness,
  isSkdTopicSlug,
  orderSkdTopics,
  resolveSkdPackageType,
  SKD_SHORT_EXPLANATION_MIN_LENGTH,
  SKD_TARGET_COUNTS,
  SKD_TOPIC_LABELS,
  SKD_TOPIC_MIN_QUESTIONS,
  SKD_TOPIC_ORDER,
  validateSkdPublish,
  validateTkpOptionPoints,
  type ReadinessIssue,
  type SkdReadiness,
  type SkdReadinessTopic,
  type SkdValidationIssueCode,
}

export const SKD_DEFAULT_DURATION_MINUTES = 100
export const SKD_TOPIC_DEFAULT_DURATION_MINUTES = 1
export const SKD_DEFAULT_POINTS_PER_CORRECT = 5

export const SKD_DEFAULT_DESCRIPTION =
  'Simulasi lengkap Seleksi Kompetensi Dasar (SKD) CPNS dengan standar 110 butir soal: TWK (30), TIU (35), dan TKP (45) dengan durasi 100 menit.'

export const SKD_TOPIC_DEFAULT_DESCRIPTION =
  'Latihan terfokus SKD CPNS berdasarkan materi terpilih untuk mengasah kecepatan dan ketepatan mengerjakan soal.'

export const SKD_DEFAULT_INSTRUCTIONS =
  'Ujian berlangsung selama 100 menit untuk seluruh materi. Kerjakan dengan teliti dan pilih jawaban terbaik pada setiap butir soal.'

export const SKD_TOPIC_DEFAULT_INSTRUCTIONS =
  'Kerjakan seluruh soal sesuai waktu yang tersedia. Pilih jawaban terbaik pada setiap butir soal.'

export const GENERIC_DEFAULT_INSTRUCTIONS =
  'Pilih satu jawaban terbaik pada setiap soal. Periksa kembali jawaban sebelum mengirim hasil.'

export const SKD_DEFAULT_THRESHOLDS = [
  { topicSlug: 'twk', passingScore: 65 },
  { topicSlug: 'tiu', passingScore: 80 },
  { topicSlug: 'tkp', passingScore: 166 },
] as const

export const SKD_DEFAULT_TOTAL_PASSING_SCORE = 311

export function getDefaultTopicDurationMinutes(questionCount: number): number {
  return Math.min(300, Math.max(1, Math.round(questionCount)))
}

export function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : randomUUID()
}

export function createSkdScoringConfig(options?: {
  packageType?: SkdPackageType
  topics?: readonly SkdTopicSlug[]
}): TryoutScoringConfig {
  const packageType = options?.packageType ?? 'full'
  if (packageType === 'topic') {
    const topics = options?.topics !== undefined ? orderSkdTopics(options.topics) : ['twk' as SkdTopicSlug]
    return {
      profile: 'skd_cpns',
      skdPackageType: 'topic',
      skdTopics: topics,
      pointsPerCorrect: SKD_DEFAULT_POINTS_PER_CORRECT,
      thresholds: [],
    }
  }
  return {
    profile: 'skd_cpns',
    skdPackageType: 'full',
    skdTopics: [...SKD_TOPIC_ORDER],
    pointsPerCorrect: SKD_DEFAULT_POINTS_PER_CORRECT,
    thresholds: SKD_DEFAULT_THRESHOLDS.map((item) => ({ ...item })),
    totalPassingScore: SKD_DEFAULT_TOTAL_PASSING_SCORE,
  }
}

export function createSkdBlankQuestion(topicSlug: SkdTopicSlug = 'twk'): TryoutQuestion {
  const isTkp = topicSlug === 'tkp'
  return {
    id: newId(),
    topicSlug,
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
  }
}

export function isBlankTryoutQuestion(question: TryoutQuestion): boolean {
  return (
    !question.prompt.trim()
    && !question.explanation.trim()
    && !question.questionImageId
    && !question.explanationImageId
    && question.options.every((option) => !option.label.trim())
  )
}

/**
 * Membuat draft kosong yang langsung terformat untuk SKD CPNS (judul dan slug kosong).
 */
export function createSkdBlankDraft(): TryoutExamInput {
  return createSkdPresetDraft({
    title: '',
    slug: '',
  })
}

/**
 * Membuat draft preset modul simulasi lengkap SKD CPNS.
 */
export function createSkdPresetDraft(current?: Partial<TryoutExamInput>): TryoutExamInput {
  return {
    title: current?.title ?? 'Simulasi Lengkap SKD CPNS',
    slug: current?.slug ?? 'simulasi-lengkap-skd-cpns',
    description: current?.description ?? SKD_DEFAULT_DESCRIPTION,
    category: 'Persiapan CPNS',
    instructions: current?.instructions ?? SKD_DEFAULT_INSTRUCTIONS,
    accessType: current?.accessType ?? 'premium',
    creditPrice: current?.creditPrice ?? 5,
    discountCreditPrice: null,
    discountStartsAt: null,
    discountEndsAt: null,
    mode: current?.mode ?? 'practice',
    simulationOpensAt: current?.simulationOpensAt ?? null,
    simulationClosesAt: current?.simulationClosesAt ?? null,
    durationMinutes: SKD_DEFAULT_DURATION_MINUTES,
    passingScore: 0,
    scoringConfig: createSkdScoringConfig({ packageType: 'full' }),
    attemptLimit: current?.attemptLimit ?? null,
    shuffleQuestions: current?.shuffleQuestions ?? false,
    status: 'draft',
    content: [{
      id: current?.content?.[0]?.id || newId(),
      sectionless: true,
      topicSlug: 'twk',
      title: 'Soal Tryout',
      description: '',
      durationMinutes: SKD_DEFAULT_DURATION_MINUTES,
      breakDurationMinutes: 0,
      questions: current?.content ? current.content.flatMap((s) => s.questions) : [createSkdBlankQuestion()],
    }],
  }
}

/**
 * Memformat draft modul tryout secara otomatis saat admin mengubah Kategori tes.
 * Memilih 'Persiapan CPNS' langsung menerapkan format baku SKD CPNS
 * (default paket Simulasi lengkap: 100 menit, tanpa section, ambang 65/80/166 & kumulatif 311, 5 opsi A-E, deskripsi & petunjuk baku).
 */
export function applyCategoryChangeToDraft(
  draft: TryoutExamInput,
  category: TryoutExamInput['category'],
  topics: readonly TryoutTopicOption[],
  alignQuestions: (section: TryoutExamInput['content'][number], topicSlug: string) => void,
): TryoutExamInput {
  const next = structuredClone(draft)
  const wasSkd = next.category === 'Persiapan CPNS' || next.scoringConfig?.profile === 'skd_cpns'
  next.category = category

  if (category === 'Persiapan CPNS') {
    next.scoringConfig = createSkdScoringConfig({ packageType: 'full' })
    next.passingScore = 0
    next.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
    if (!next.description.trim()) {
      next.description = SKD_DEFAULT_DESCRIPTION
    }
    if (!next.instructions.trim() || next.instructions.trim() === GENERIC_DEFAULT_INSTRUCTIONS) {
      next.instructions = SKD_DEFAULT_INSTRUCTIONS
    }

    const locked = applySkdSectionlessLock(next)
    const section = locked.content[0]!
    section.topicSlug = 'twk'
    section.title = 'Soal Tryout'
    section.description = ''
    section.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
    section.breakDurationMinutes = 0
    section.questions = section.questions.map((question) => {
      if (isSkdTopicSlug(question.topicSlug)) {
        return ensureFiveOptions(question)
      }
      const proxySection = { ...section, questions: [question] }
      alignQuestions(proxySection, 'twk')
      return convertQuestionTopic(proxySection.questions[0]!, 'twk')
    })
    if (section.questions.length === 0) {
      section.questions = [createSkdBlankQuestion()]
    }
    next.content = [section]
    return next
  }

  if (wasSkd) {
    next.scoringConfig = null
    if (next.passingScore === 0) {
      next.passingScore = 65
    }
    if (next.description.trim() === SKD_DEFAULT_DESCRIPTION || next.description.trim() === SKD_TOPIC_DEFAULT_DESCRIPTION) {
      next.description = ''
    }
    if (next.instructions.trim() === SKD_DEFAULT_INSTRUCTIONS || next.instructions.trim() === SKD_TOPIC_DEFAULT_INSTRUCTIONS) {
      next.instructions = GENERIC_DEFAULT_INSTRUCTIONS
    }

    if (next.content.length === 1 && next.content[0]?.sectionless) {
      const first = next.content[0]!
      first.sectionless = false
      if (first.durationMinutes === SKD_DEFAULT_DURATION_MINUTES) {
        first.durationMinutes = 30
      }
      if (first.questions.length === 1 && isBlankTryoutQuestion(first.questions[0]!)) {
        const defaultTopicSlug = topics[0]?.slug ?? 'logika-penalaran'
        first.questions = [{
          id: first.questions[0]!.id,
          topicSlug: defaultTopicSlug,
          questionType: 'single_correct',
          prompt: '',
          explanation: '',
          options: [
            { id: newId(), label: '', isCorrect: true },
            { id: newId(), label: '', isCorrect: false },
          ],
        }]
      }
    }

    next.content.forEach((section) => {
      section.questions.forEach((question) => {
        question.subtopicSlug = undefined
      })
    })
  }

  applyTryoutCategoryToSections(next.content, topics, alignQuestions)
  next.durationMinutes = next.content.reduce((total, section) => total + section.durationMinutes, 0)
  return next
}

/**
 * Memastikan exam SKD dalam mode sectionless (satu timer) tanpa meratakan topicSlug soal.
 */
export function applySkdSectionlessLock(draft: TryoutExamInput): TryoutExamInput {
  const next = structuredClone(draft)
  if (next.content.length === 1 && next.content[0]?.sectionless) {
    return next
  }

  const allQuestions = next.content.flatMap((sec) =>
    sec.questions.map((q) => ({
      ...q,
      topicSlug: q.topicSlug || sec.topicSlug,
    })),
  )

  const first = next.content[0] || {
    id: newId(),
    topicSlug: 'twk',
    title: 'Soal Tryout',
    description: '',
    durationMinutes: 100,
    breakDurationMinutes: 0,
    questions: [],
  }

  first.sectionless = true
  first.title = 'Soal Tryout'
  first.description = ''
  first.breakDurationMinutes = 0
  first.durationMinutes = next.durationMinutes || 100
  first.questions = allQuestions.map((q) => ensureFiveOptions(q))

  next.content = [first]
  return next
}

function clampTopicDuration(candidate: unknown, fallbackCount: number): number {
  const num = Number(candidate)
  if (Number.isFinite(num) && num >= 1) {
    return Math.min(300, Math.round(num))
  }
  return getDefaultTopicDurationMinutes(fallbackCount)
}

/**
 * Menormalkan input modul tryout kategori 'Persiapan CPNS' di sisi server maupun client
 * sesuai jenis paket (`full` atau `topic`) tanpa mengubah teks soal, pembahasan,
 * poin opsi TKP, judul, slug, akses, harga, atau jadwal simulasi.
 */
export function normalizeSkdExamInput(input: TryoutExamInput): TryoutExamInput {
  if (input.category !== 'Persiapan CPNS') {
    return input
  }

  const next = structuredClone(input)
  const resolved = resolveSkdPackageType(next.scoringConfig, next.content)
  const locked = applySkdSectionlessLock(next)
  const first = locked.content[0]
  const questionCount = first?.questions.length ?? 0

  if (resolved.packageType === 'topic') {
    const explicitTopics = Array.isArray(next.scoringConfig?.skdTopics)
      ? orderSkdTopics(next.scoringConfig.skdTopics)
      : resolved.topics
    const rawDuration = Number.isFinite(next.durationMinutes) && next.durationMinutes >= 1
      ? next.durationMinutes
      : first?.durationMinutes
    const topicDuration = clampTopicDuration(rawDuration, questionCount)

    locked.scoringConfig = createSkdScoringConfig({ packageType: 'topic', topics: explicitTopics })
    locked.passingScore = 0
    locked.durationMinutes = topicDuration

    if (first) {
      first.sectionless = true
      first.title = 'Soal Tryout'
      first.description = ''
      first.durationMinutes = topicDuration
      first.breakDurationMinutes = 0
      first.topicSlug = explicitTopics[0] ?? (isSkdTopicSlug(first.topicSlug) ? first.topicSlug : 'twk')
      first.questions = first.questions.map((question) => ensureFiveOptions(question))
      locked.content = [first]
    }
    return locked
  }

  locked.scoringConfig = createSkdScoringConfig({ packageType: 'full' })
  locked.passingScore = 0
  locked.durationMinutes = SKD_DEFAULT_DURATION_MINUTES

  if (first) {
    first.sectionless = true
    first.title = 'Soal Tryout'
    first.description = ''
    first.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
    first.breakDurationMinutes = 0
    if (!isSkdTopicSlug(first.topicSlug)) {
      first.topicSlug = 'twk'
    }
    first.questions = first.questions.map((question) => ensureFiveOptions(question))
    locked.content = [first]
  }

  return locked
}

/**
 * Menormalkan payload mentah JSON sebelum validasi Zod saat kategori adalah 'Persiapan CPNS'
 * sehingga klien tidak bisa menyelundupkan ambang/poin/durasi buatan sendiri.
 */
export function coerceRawSkdExamPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const record = raw as Record<string, unknown>
  if (record.category !== 'Persiapan CPNS') return raw

  const cloned = structuredClone(record)
  const rawConfig = cloned.scoringConfig && typeof cloned.scoringConfig === 'object' && !Array.isArray(cloned.scoringConfig)
    ? (cloned.scoringConfig as TryoutScoringConfig)
    : null
  const rawContent = Array.isArray(cloned.content)
    ? (cloned.content as Array<{ topicSlug?: string; durationMinutes?: number; questions?: Array<{ topicSlug?: string }> }>)
    : []

  const resolved = resolveSkdPackageType(
    rawConfig,
    rawContent.map((section) => ({
      topicSlug: typeof section?.topicSlug === 'string' ? section.topicSlug : undefined,
      questions: Array.isArray(section?.questions)
        ? section.questions.map((q) => ({ topicSlug: typeof q?.topicSlug === 'string' ? q.topicSlug : undefined }))
        : [],
    })),
  )

  const questionCount = rawContent.reduce((sum, s) => sum + (Array.isArray(s?.questions) ? s.questions.length : 0), 0)

  if (resolved.packageType === 'topic') {
    const explicitTopics = Array.isArray(rawConfig?.skdTopics)
      ? orderSkdTopics(rawConfig.skdTopics)
      : resolved.topics
    const firstSectionDuration = rawContent[0]?.durationMinutes
    const topicDuration = clampTopicDuration(
      Number.isFinite(Number(cloned.durationMinutes)) && Number(cloned.durationMinutes) >= 1
        ? cloned.durationMinutes
        : firstSectionDuration,
      questionCount,
    )

    cloned.scoringConfig = createSkdScoringConfig({ packageType: 'topic', topics: explicitTopics })
    cloned.passingScore = 0
    cloned.durationMinutes = topicDuration

    if (
      Array.isArray(cloned.content)
      && cloned.content.length > 0
      && cloned.content.every((section) => (
        section
        && typeof section === 'object'
        && Array.isArray((section as Record<string, unknown>).questions)
        && ((section as Record<string, unknown>).questions as unknown[]).every((question) => (
          question
          && typeof question === 'object'
          && Array.isArray((question as Record<string, unknown>).options)
        ))
      ))
    ) {
      const locked = applySkdSectionlessLock({
        ...(cloned as unknown as TryoutExamInput),
        durationMinutes: topicDuration,
      })
      const first = locked.content[0]
      if (first) {
        first.sectionless = true
        first.title = 'Soal Tryout'
        first.description = ''
        first.durationMinutes = topicDuration
        first.breakDurationMinutes = 0
        first.topicSlug = explicitTopics[0] ?? (isSkdTopicSlug(first.topicSlug) ? first.topicSlug : 'twk')
        first.questions = first.questions.map((question) => ensureFiveOptions(question))
        cloned.content = [first]
      }
    }
    return cloned
  }

  cloned.scoringConfig = createSkdScoringConfig({ packageType: 'full' })
  cloned.passingScore = 0
  cloned.durationMinutes = SKD_DEFAULT_DURATION_MINUTES

  if (
    Array.isArray(cloned.content)
    && cloned.content.length > 0
    && cloned.content.every((section) => (
      section
      && typeof section === 'object'
      && Array.isArray((section as Record<string, unknown>).questions)
      && ((section as Record<string, unknown>).questions as unknown[]).every((question) => (
        question
        && typeof question === 'object'
        && Array.isArray((question as Record<string, unknown>).options)
      ))
    ))
  ) {
    const locked = applySkdSectionlessLock({
      ...(cloned as unknown as TryoutExamInput),
      durationMinutes: SKD_DEFAULT_DURATION_MINUTES,
    })
    const first = locked.content[0]
    if (first) {
      first.sectionless = true
      first.title = 'Soal Tryout'
      first.description = ''
      first.durationMinutes = SKD_DEFAULT_DURATION_MINUTES
      first.breakDurationMinutes = 0
      if (!isSkdTopicSlug(first.topicSlug)) {
        first.topicSlug = 'twk'
      }
      first.questions = first.questions.map((question) => ensureFiveOptions(question))
      cloned.content = [first]
    }
  }

  return cloned
}

/**
 * Memastikan soal memiliki tepat 5 pilihan jawaban (A-E).
 */
export function ensureFiveOptions(question: TryoutQuestion): TryoutQuestion {
  const q = structuredClone(question)
  const isSingle = q.questionType === 'single_correct'

  if (q.options.length < 5) {
    while (q.options.length < 5) {
      const idx = q.options.length
      q.options.push({
        id: newId(),
        label: '',
        isCorrect: false,
        scoreValue: isSingle ? null : Math.max(1, 5 - idx),
      })
    }
  } else if (q.options.length > 5) {
    q.options = q.options.slice(0, 5)
  }

  return q
}

/**
 * Mengonversi topik soal SKD (TWK/TIU/TKP), secara otomatis menurunkan
 * questionType dan struktur pilihan jawabannya.
 */
export function convertQuestionTopic(
  question: TryoutQuestion,
  newTopic: 'twk' | 'tiu' | 'tkp',
  _defaultPointsPerCorrect: number = 5,
): TryoutQuestion {
  const q = ensureFiveOptions(question)
  q.topicSlug = newTopic

  if (q.subtopicSlug && !isValidSubtopicForTopic(q.subtopicSlug, newTopic)) {
    q.subtopicSlug = undefined
  }

  if (newTopic === 'tkp') {
    q.questionType = 'weighted_choice'
    const existingValues = q.options.map((o: { scoreValue?: number | null }) => o.scoreValue).filter((v: number | null | undefined): v is number => v !== null && v !== undefined)
    const unique = new Set(existingValues)
    const hasValidScale = existingValues.length === 5 && unique.size === 5 && existingValues.every((v: number) => v >= 1 && v <= 5)

    q.options.forEach((opt: { isCorrect?: boolean; scoreValue?: number | null }, idx: number) => {
      opt.isCorrect = false
      if (!hasValidScale) {
        opt.scoreValue = 5 - idx
      }
    })
  } else {
    q.questionType = 'single_correct'
    const hadCorrect = q.options.some((o: { isCorrect?: boolean }) => o.isCorrect)
    q.options.forEach((opt: { isCorrect?: boolean; scoreValue?: number | null }, idx: number) => {
      opt.scoreValue = null
      if (!hadCorrect) {
        opt.isCorrect = idx === 0
      }
    })
  }

  return q
}

/**
 * Mewarisi sub-materi dari soal sebelumnya jika topiknya sama.
 */
export function inheritSubtopic(lastQuestion: TryoutQuestion | undefined, targetTopic: string): string | undefined {
  if (!lastQuestion || !lastQuestion.subtopicSlug) return undefined
  if (lastQuestion.topicSlug !== targetTopic) return undefined
  return lastQuestion.subtopicSlug
}

/**
 * Pelabelan massal sub-materi ke beberapa soal terpilih.
 * Hanya berhasil jika seluruh soal memiliki topik yang cocok dengan sub-materi.
 */
export function applyBulkSubtopic(
  questions: TryoutQuestion[],
  selectedIds: Set<string>,
  subtopicSlug: string,
): { success: boolean; updatedCount: number; error?: string } {
  const targetSubtopic = findSubtopic(subtopicSlug)
  if (!targetSubtopic) {
    return { success: false, updatedCount: 0, error: `Sub-materi '${subtopicSlug}' tidak dikenal.` }
  }

  const selected = questions.filter((q) => selectedIds.has(q.id))
  if (selected.length === 0) {
    return { success: false, updatedCount: 0, error: 'Tidak ada soal yang dipilih.' }
  }

  const hasMismatch = selected.some((q) => q.topicSlug !== targetSubtopic.topicSlug)
  if (hasMismatch) {
    return {
      success: false,
      updatedCount: 0,
      error: `Soal yang dipilih memiliki topik berbeda. Sub-materi '${targetSubtopic.name}' hanya untuk topik ${targetSubtopic.topicSlug.toUpperCase()}.`,
    }
  }

  selected.forEach((q) => {
    q.subtopicSlug = targetSubtopic.slug
  })

  return { success: true, updatedCount: selected.length }
}

/**
 * Memfilter soal berdasarkan filter sub-materi ('all', '__unlabeled__', atau slug tertentu).
 */
export function filterQuestionsBySubtopic(questions: TryoutQuestion[], filter: string): TryoutQuestion[] {
  if (!filter || filter === 'all') return questions
  if (filter === '__unlabeled__') {
    return questions.filter((q) => !q.subtopicSlug)
  }
  return questions.filter((q) => q.subtopicSlug === filter)
}
