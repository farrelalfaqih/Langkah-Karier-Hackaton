import type {
  SkdPackageType,
  SkdTopicSlug,
  TryoutScoringConfig,
} from '@/db/schema/tryouts'
import type { TryoutExamInput } from './schema'
import { isValidSubtopicForTopic } from './subtopics'

export const SKD_TOPIC_ORDER: readonly SkdTopicSlug[] = ['twk', 'tiu', 'tkp']

export const SKD_TOPIC_LABELS: Record<SkdTopicSlug, string> = {
  twk: 'Tes Wawasan Kebangsaan',
  tiu: 'Tes Intelegensia Umum',
  tkp: 'Tes Karakteristik Pribadi',
}

export const SKD_TARGET_COUNTS: Record<SkdTopicSlug, number> = {
  twk: 30,
  tiu: 35,
  tkp: 45,
}

export const SKD_TOPIC_MIN_QUESTIONS = 5
export const SKD_SHORT_EXPLANATION_MIN_LENGTH = 40

const SKD_TOPIC_SET = new Set<string>(SKD_TOPIC_ORDER)

export function isSkdTopicSlug(slug: string | undefined | null): slug is SkdTopicSlug {
  return Boolean(slug && SKD_TOPIC_SET.has(slug))
}

export function orderSkdTopics(topics: Iterable<string>): SkdTopicSlug[] {
  const unique = new Set<SkdTopicSlug>()
  for (const slug of topics) {
    if (isSkdTopicSlug(slug)) {
      unique.add(slug)
    }
  }
  return SKD_TOPIC_ORDER.filter((slug) => unique.has(slug))
}

type SectionWithOptionalTopic = {
  topicSlug?: string
  questions: Array<{ topicSlug?: string }>
}

/**
 * Menentukan jenis paket SKD ('full' atau 'topic') dan daftar materi aktifnya.
 * Dipakai bersama di UI admin, normalisasi/validasi server, penilaian, runner, dan leaderboard.
 *
 * Data lama tanpa `skdPackageType`: dianggap `full` bila memuat ketiga materi (TWK, TIU, TKP),
 * selain itu dianggap `topic` dengan `topics` berisi materi yang ada pada modul.
 */
export function resolveSkdPackageType(
  config: TryoutScoringConfig | null | undefined,
  content: ReadonlyArray<SectionWithOptionalTopic>,
): { packageType: SkdPackageType; topics: SkdTopicSlug[] } {
  const presentTopics = new Set<SkdTopicSlug>()
  for (const section of content) {
    for (const question of section.questions) {
      const candidate = question.topicSlug ?? section.topicSlug
      if (isSkdTopicSlug(candidate)) {
        presentTopics.add(candidate)
      }
    }
  }
  const orderedPresent = SKD_TOPIC_ORDER.filter((slug) => presentTopics.has(slug))

  if (config?.skdPackageType === 'full') {
    return { packageType: 'full', topics: [...SKD_TOPIC_ORDER] }
  }

  if (config?.skdPackageType === 'topic') {
    const explicit = Array.isArray(config.skdTopics)
      ? orderSkdTopics(config.skdTopics)
      : orderedPresent
    return { packageType: 'topic', topics: explicit }
  }

  if (orderedPresent.length === SKD_TOPIC_ORDER.length) {
    return { packageType: 'full', topics: [...SKD_TOPIC_ORDER] }
  }

  return { packageType: 'topic', topics: orderedPresent }
}

/**
 * Validasi poin opsi TKP: harus angka bulat 1–5 untuk kelima pilihan tanpa duplikat.
 */
export function validateTkpOptionPoints(options: ReadonlyArray<{ scoreValue?: number | null }>): {
  valid: boolean
  error?: string
} {
  if (options.length !== 5) {
    return { valid: false, error: 'Soal TKP harus memiliki tepat 5 pilihan jawaban.' }
  }
  const values = options.map((option) => option.scoreValue ?? 0)
  for (const value of values) {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      return { valid: false, error: 'Nilai pilihan TKP harus antara 1 dan 5.' }
    }
  }
  const seen = new Set<number>()
  for (const value of values) {
    if (seen.has(value)) {
      return { valid: false, error: `Poin tidak boleh duplikat (ada dua pilihan bernilai ${value}).` }
    }
    seen.add(value)
  }
  return { valid: true }
}

export type SkdValidationIssueCode =
  | 'NOT_SECTIONLESS'
  | 'INSUFFICIENT_QUESTIONS'
  | 'EXCESS_QUESTIONS'
  | 'NO_TOPICS_SELECTED'
  | 'MIN_TOPIC_QUESTIONS'
  | 'DISALLOWED_TOPIC'
  | 'EMPTY_PROMPT'
  | 'EMPTY_EXPLANATION'
  | 'INVALID_OPTIONS'
  | 'INVALID_SINGLE_CORRECT'
  | 'INVALID_TKP_POINTS'
  | 'THRESHOLD_EXCEEDS_MAX'
  | 'UNLABELED_SUBTOPIC'
  | 'SHORT_EXPLANATION'

export type ReadinessIssue = {
  code: SkdValidationIssueCode | string
  message: string
  questionIds: string[]
}

export type SkdReadinessTopic = {
  slug: SkdTopicSlug
  label: string
  count: number
  target: number | null
}

export type SkdReadiness = {
  packageType: SkdPackageType
  ready: boolean
  topics: SkdReadinessTopic[]
  required: ReadinessIssue[]
  suggestions: ReadinessIssue[]
}

function formatIndonesianList(items: string[]): string {
  if (items.length === 0) return ''
  if (items.length === 1) return items[0]!
  if (items.length === 2) return `${items[0]} dan ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`
}

function evaluateSkdReadiness(
  input: TryoutExamInput,
  config: TryoutScoringConfig,
  options: { checkThresholdSafeguard: boolean },
): SkdReadiness {
  const { packageType, topics: selectedTopics } = resolveSkdPackageType(config, input.content)
  const selectedTopicSet = new Set<SkdTopicSlug>(selectedTopics)

  const required: ReadinessIssue[] = []
  const suggestions: ReadinessIssue[] = []

  // 1. Wajib tanpa section (satu timer)
  const isSectionless = input.content.length === 1 && input.content[0]?.sectionless === true
  if (!isSectionless) {
    required.push({
      code: 'NOT_SECTIONLESS',
      message: 'Tryout SKD CPNS harus tanpa section (satu timer untuk seluruh soal).',
      questionIds: [],
    })
  }

  const allQuestions = input.content.flatMap((section) =>
    section.questions.map((question) => ({
      question,
      resolvedTopicSlug: question.topicSlug ?? section.topicSlug ?? '',
    })),
  )

  const topicCounts: Record<SkdTopicSlug, number> = { twk: 0, tiu: 0, tkp: 0 }
  const topicMaxPoints: Record<SkdTopicSlug, number> = { twk: 0, tiu: 0, tkp: 0 }

  const disallowedTopicIds: string[] = []
  const emptyPromptIds: string[] = []
  const emptyExplanationIds: string[] = []
  const invalidOptionsIds: string[] = []
  const invalidSingleCorrectIds: string[] = []
  const invalidTkpPointsIds: string[] = []
  const unlabeledSubtopicIds: string[] = []
  const shortExplanationIds: string[] = []

  for (const { question, resolvedTopicSlug } of allQuestions) {
    const validSkdTopic = isSkdTopicSlug(question.topicSlug) ? question.topicSlug : null
    const effectiveTopic = validSkdTopic ?? (isSkdTopicSlug(resolvedTopicSlug) ? resolvedTopicSlug : null)

    if (validSkdTopic) {
      topicCounts[validSkdTopic] += 1
      const qMax = question.questionType === 'weighted_choice'
        ? Math.max(...question.options.map((option) => option.scoreValue ?? 0), 0)
        : (config.pointsPerCorrect ?? 5)
      topicMaxPoints[validSkdTopic] += qMax
    }

    if (packageType === 'topic') {
      if (selectedTopics.length > 0 && (!validSkdTopic || !selectedTopicSet.has(validSkdTopic))) {
        disallowedTopicIds.push(question.id)
      }
    } else if (!validSkdTopic) {
      disallowedTopicIds.push(question.id)
    }

    if (!(question.prompt ?? '').trim()) {
      emptyPromptIds.push(question.id)
    }

    const trimmedExplanation = (question.explanation ?? '').trim()
    if (!trimmedExplanation) {
      emptyExplanationIds.push(question.id)
    } else if (trimmedExplanation.length < SKD_SHORT_EXPLANATION_MIN_LENGTH) {
      shortExplanationIds.push(question.id)
    }

    const hasFiveLabeledOptions = question.options.length === 5
      && question.options.every((option) => (option.label ?? '').trim().length > 0)
    if (!hasFiveLabeledOptions) {
      invalidOptionsIds.push(question.id)
    }

    const topicForType = effectiveTopic
    if (topicForType === 'tkp' || (topicForType === null && question.questionType === 'weighted_choice')) {
      if (question.options.length === 5 && (question.questionType !== 'weighted_choice' || !validateTkpOptionPoints(question.options).valid)) {
        invalidTkpPointsIds.push(question.id)
      }
    } else if (topicForType === 'twk' || topicForType === 'tiu' || question.questionType === 'single_correct') {
      const correctCount = question.options.filter((option) => option.isCorrect).length
      if (question.questionType !== 'single_correct' || correctCount !== 1) {
        invalidSingleCorrectIds.push(question.id)
      }
    }

    if (effectiveTopic && (!question.subtopicSlug || !isValidSubtopicForTopic(question.subtopicSlug, effectiveTopic))) {
      unlabeledSubtopicIds.push(question.id)
    }
  }

  // 2. Cek jumlah & cakupan materi sesuai jenis paket
  if (packageType === 'full') {
    const missingParts: string[] = []
    const excessParts: string[] = []
    for (const slug of SKD_TOPIC_ORDER) {
      const count = topicCounts[slug]
      const target = SKD_TARGET_COUNTS[slug]
      if (count < target) {
        missingParts.push(`${target - count} soal ${slug.toUpperCase()}`)
      } else if (count > target) {
        excessParts.push(`${count - target} soal ${slug.toUpperCase()} (target ${target})`)
      }
    }
    if (missingParts.length > 0) {
      required.push({
        code: 'INSUFFICIENT_QUESTIONS',
        message: `Tambah ${formatIndonesianList(missingParts)}.`,
        questionIds: [],
      })
    }
    if (excessParts.length > 0) {
      required.push({
        code: 'EXCESS_QUESTIONS',
        message: `Kurangi ${formatIndonesianList(excessParts)}.`,
        questionIds: [],
      })
    }
    if (disallowedTopicIds.length > 0) {
      required.push({
        code: 'DISALLOWED_TOPIC',
        message: `${disallowedTopicIds.length} soal belum menggunakan materi SKD (TWK, TIU, atau TKP).`,
        questionIds: disallowedTopicIds,
      })
    }

    // Pengaman internal di server untuk paket lengkap
    if (options.checkThresholdSafeguard && missingParts.length === 0) {
      for (const threshold of config.thresholds) {
        if (!isSkdTopicSlug(threshold.topicSlug)) continue
        const maxPoints = topicMaxPoints[threshold.topicSlug]
        if (threshold.passingScore > maxPoints) {
          required.push({
            code: 'THRESHOLD_EXCEEDS_MAX',
            message: `Ambang ${threshold.topicSlug.toUpperCase()} (${threshold.passingScore}) melebihi poin maksimum (${maxPoints}).`,
            questionIds: [],
          })
        }
      }
      if (config.totalPassingScore !== undefined) {
        const totalMaxPoints = topicMaxPoints.twk + topicMaxPoints.tiu + topicMaxPoints.tkp
        if (config.totalPassingScore > totalMaxPoints) {
          required.push({
            code: 'THRESHOLD_EXCEEDS_MAX',
            message: `Ambang kumulatif (${config.totalPassingScore}) melebihi poin maksimum (${totalMaxPoints}).`,
            questionIds: [],
          })
        }
      }
    }
  } else {
    if (selectedTopics.length === 0) {
      required.push({
        code: 'NO_TOPICS_SELECTED',
        message: 'Pilih minimal satu materi untuk paket latihan.',
        questionIds: [],
      })
    } else {
      const missingParts: string[] = []
      for (const slug of selectedTopics) {
        const count = topicCounts[slug]
        if (count < SKD_TOPIC_MIN_QUESTIONS) {
          missingParts.push(`${SKD_TOPIC_MIN_QUESTIONS - count} soal ${slug.toUpperCase()}`)
        }
      }
      if (missingParts.length > 0) {
        required.push({
          code: 'MIN_TOPIC_QUESTIONS',
          message: `Setiap materi terpilih minimal ${SKD_TOPIC_MIN_QUESTIONS} soal. Tambah ${formatIndonesianList(missingParts)}.`,
          questionIds: [],
        })
      }
      if (disallowedTopicIds.length > 0) {
        const allowedList = formatIndonesianList(selectedTopics.map((slug) => slug.toUpperCase()))
        required.push({
          code: 'DISALLOWED_TOPIC',
          message: `${disallowedTopicIds.length} soal berada di luar materi terpilih (${allowedList}).`,
          questionIds: disallowedTopicIds,
        })
      }
    }
  }

  // 3. Cek kelengkapan tiap soal (dikelompokkan satu isu per jenis)
  if (emptyPromptIds.length > 0) {
    required.push({
      code: 'EMPTY_PROMPT',
      message: `${emptyPromptIds.length} soal belum memiliki teks pertanyaan.`,
      questionIds: emptyPromptIds,
    })
  }
  if (emptyExplanationIds.length > 0) {
    required.push({
      code: 'EMPTY_EXPLANATION',
      message: `${emptyExplanationIds.length} soal belum memiliki pembahasan.`,
      questionIds: emptyExplanationIds,
    })
  }
  if (invalidOptionsIds.length > 0) {
    required.push({
      code: 'INVALID_OPTIONS',
      message: `${invalidOptionsIds.length} soal belum memiliki 5 pilihan jawaban yang lengkap.`,
      questionIds: invalidOptionsIds,
    })
  }
  if (invalidSingleCorrectIds.length > 0) {
    required.push({
      code: 'INVALID_SINGLE_CORRECT',
      message: `${invalidSingleCorrectIds.length} soal TWK/TIU harus memiliki tepat satu jawaban benar.`,
      questionIds: invalidSingleCorrectIds,
    })
  }
  if (invalidTkpPointsIds.length > 0) {
    required.push({
      code: 'INVALID_TKP_POINTS',
      message: `${invalidTkpPointsIds.length} soal TKP harus memiliki poin 1–5 tanpa duplikat pada kelima pilihan.`,
      questionIds: invalidTkpPointsIds,
    })
  }

  // 4. Saran (tidak memblokir publikasi)
  if (unlabeledSubtopicIds.length > 0) {
    suggestions.push({
      code: 'UNLABELED_SUBTOPIC',
      message: `${unlabeledSubtopicIds.length} soal belum diberi sub-materi, jadi tidak muncul di Peta Kemampuan peserta.`,
      questionIds: unlabeledSubtopicIds,
    })
  }
  if (shortExplanationIds.length > 0) {
    suggestions.push({
      code: 'SHORT_EXPLANATION',
      message: `${shortExplanationIds.length} soal memiliki pembahasan singkat (kurang dari ${SKD_SHORT_EXPLANATION_MIN_LENGTH} karakter).`,
      questionIds: shortExplanationIds,
    })
  }

  const displayedTopics = packageType === 'full' ? SKD_TOPIC_ORDER : selectedTopics
  const topics: SkdReadinessTopic[] = displayedTopics.map((slug) => ({
    slug,
    label: SKD_TOPIC_LABELS[slug],
    count: topicCounts[slug],
    target: packageType === 'full' ? SKD_TARGET_COUNTS[slug] : null,
  }))

  return {
    packageType,
    ready: required.length === 0,
    topics,
    required,
    suggestions,
  }
}

/**
 * Validasi kelayakan publikasi di server untuk modul SKD CPNS.
 */
export function validateSkdPublish(input: TryoutExamInput, config: TryoutScoringConfig): ReadinessIssue[] {
  return evaluateSkdReadiness(input, config, { checkThresholdSafeguard: true }).required
}

/**
 * Menghitung kesiapan publikasi secara reaktif untuk panel admin SKD CPNS.
 */
export function computeSkdReadiness(input: TryoutExamInput, config: TryoutScoringConfig): SkdReadiness {
  return evaluateSkdReadiness(input, config, { checkThresholdSafeguard: false })
}
