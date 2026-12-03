import type { TryoutScoringConfig, TryoutSectionContent } from '@/db/schema/tryouts'
import { resolveSkdPackageType, SKD_TOPIC_ORDER } from './skd-validation'
import { findSubtopic } from './subtopics'

type QuestionContent = TryoutSectionContent['questions'][number]

/** Menentukan topicSlug untuk sebuah soal: question.topicSlug ?? section.topicSlug */
function resolveTopicSlug(question: QuestionContent, section: TryoutSectionContent): string {
  return question.topicSlug ?? section.topicSlug ?? 'logika-penalaran'
}

/** Review per soal dengan info penuh untuk ditampilkan di UI hasil. */
type QuestionReview = {
  sectionId: string
  sectionTitle: string
  questionId: string
  prompt: string
  questionImageUrl: string | null
  questionType: 'single_correct' | 'weighted_choice'
  selectedAnswer: string | null
  correctAnswer: string | null
  options: Array<{ id: string; label: string; isCorrect: boolean; isSelected: boolean }>
  isCorrect: boolean | null
  scoreAwarded: number
  maxScore: number
  explanation: string
  explanationImageUrl: string | null
  topicSlug: string
  subtopicSlug: string | null
}

/**
 * Lapisan 1: menilai satu soal. Fungsi murni, tidak bergantung pada profile.
 * Profile standard: single_correct maxScore=1, skor 1/0. weighted_choice: maxScore=max(scoreValue),
 * skor=scoreValue terpilih. personality_scale: skor 0.
 *
 * Profile skd_cpns: single_correct menggunakan pointsPerCorrect untuk maxScore dan skor.
 * weighted_choice tetap menggunakan scoreValue opsi.
 */
function scoreQuestion(
  section: TryoutSectionContent,
  question: QuestionContent,
  selectedId: string | null,
  config: TryoutScoringConfig | null,
): QuestionReview {
  const selected = question.options.find((option) => option.id === selectedId)
  const questionType = question.questionType ?? 'single_correct'
  const correct = questionType === 'single_correct' ? question.options.find((option) => option.isCorrect) ?? null : null
  const isSkd = config?.profile === 'skd_cpns'
  const pointsPerCorrect = isSkd ? (config?.pointsPerCorrect ?? 1) : 1

  const maxScore = questionType === 'weighted_choice'
    ? Math.max(...question.options.map((option) => option.scoreValue ?? 0), 0)
    : isSkd
      ? pointsPerCorrect
      : 1

  const scoreAwarded = questionType === 'weighted_choice'
    ? selected?.scoreValue ?? 0
    : isSkd
      ? (selectedId === correct?.id ? pointsPerCorrect : 0)
      : (selectedId === correct?.id ? 1 : 0)

  return {
    sectionId: section.id,
    sectionTitle: section.title,
    questionId: question.id,
    prompt: question.prompt,
    questionImageUrl: question.questionImageId ? `/api/tryouts/images/${question.questionImageId}` : null,
    questionType,
    selectedAnswer: selected?.label ?? null,
    correctAnswer: correct?.label ?? null,
    options: question.options.map((option) => ({
      id: option.id,
      label: option.label,
      isCorrect: questionType === 'single_correct' && option.isCorrect,
      isSelected: option.id === selectedId,
    })),
    isCorrect: questionType === 'single_correct' ? selectedId === correct?.id : null,
    scoreAwarded,
    maxScore,
    explanation: question.explanation,
    explanationImageUrl: question.explanationImageId ? `/api/tryouts/images/${question.explanationImageId}` : null,
    topicSlug: resolveTopicSlug(question, section),
    subtopicSlug: question.subtopicSlug ?? null,
  }
}

/** Rincian agregat topik untuk profil standard. */
export type TopicScoreSummary = {
  topicSlug: string
  points: number
  maxPoints: number
  score: number | null
  correct: number
  total: number
}

/** Rincian agregat topik untuk profil skd_cpns. */
export type SkdTopicResult = {
  topicSlug: string
  points: number
  maxPoints: number
  passingScore: number | null
  passed: boolean | null
}

/** Tipe result untuk profile standard. */
type StandardResult = {
  score: number | null
  correct: number
  total: number
  unanswered: number
  passed: boolean | null
  passingScore: number
  sections: Array<{ id: string; title: string; correct: number; total: number; score: number | null }>
  topics?: TopicScoreSummary[]
  personality: Array<{ dimension: string; total: number; maximum: number; answered: number }>
  reviews: QuestionReview[]
}

export type SkdSubtopicResult = {
  subtopicSlug: string | null
  topicSlug: string
  groupSlug: string | null
  points: number
  maxPoints: number
  correct: number
  answered: number
  unanswered: number
  total: number
}

/** Tambahan field untuk profile skd_cpns. */
export type SkdResult = Omit<StandardResult, 'topics'> & {
  points: number
  maxPoints: number
  topics: SkdTopicResult[]
  subtopics: SkdSubtopicResult[]
}

export type TryoutScoreResult = StandardResult | SkdResult

/**
 * Lapisan 2 & 3 untuk profile skd_cpns: agregasi per topik dan putusan lulus.
 * Lulus = SEMUA topik points >= passingScore DAN (totalPassingScore kosong ATAU total >= totalPassingScore).
 */
function buildSkdResult(content: TryoutSectionContent[], reviews: QuestionReview[], config: TryoutScoringConfig, passingScore: number): SkdResult {
  const points = reviews.reduce((sum, review) => sum + review.scoreAwarded, 0)
  const maxPoints = reviews.reduce((sum, review) => sum + review.maxScore, 0)

  // Lapisan 2: agregasi per topik & per sub-materi
  const topicMap = new Map<string, { points: number; maxPoints: number }>()
  const subtopicMap = new Map<string, SkdSubtopicResult>()

  for (const review of reviews) {
    const existing = topicMap.get(review.topicSlug) ?? { points: 0, maxPoints: 0 }
    existing.points += review.scoreAwarded
    existing.maxPoints += review.maxScore
    topicMap.set(review.topicSlug, existing)

    const subSlug = review.subtopicSlug
    const groupKey = `${review.topicSlug}::${subSlug ?? '__null__'}`
    let item = subtopicMap.get(groupKey)
    if (!item) {
      const taxonomy = subSlug ? findSubtopic(subSlug) : undefined
      item = {
        subtopicSlug: subSlug,
        topicSlug: review.topicSlug,
        groupSlug: taxonomy?.groupSlug ?? null,
        points: 0,
        maxPoints: 0,
        correct: 0,
        answered: 0,
        unanswered: 0,
        total: 0,
      }
      subtopicMap.set(groupKey, item)
    }

    item.points += review.scoreAwarded
    item.maxPoints += review.maxScore
    if (review.isCorrect === true) {
      item.correct += 1
    }
    if (review.selectedAnswer !== null) {
      item.answered += 1
    } else {
      item.unanswered += 1
    }
    item.total += 1
  }

  const subtopics = Array.from(subtopicMap.values())

  const { packageType } = resolveSkdPackageType(config, content)

  const topicOrderRank = (slug: string): number => {
    const idx = SKD_TOPIC_ORDER.indexOf(slug as (typeof SKD_TOPIC_ORDER)[number])
    return idx === -1 ? SKD_TOPIC_ORDER.length : idx
  }

  const topics: SkdTopicResult[] = Array.from(topicMap.entries())
    .sort(([a], [b]) => topicOrderRank(a) - topicOrderRank(b))
    .map(([topicSlug, data]) => {
    if (packageType === 'topic') {
      return {
        topicSlug,
        points: data.points,
        maxPoints: data.maxPoints,
        passingScore: null,
        passed: null,
      }
    }
    const threshold = config.thresholds.find((t) => t.topicSlug === topicSlug)
    const topicPassingScore = threshold?.passingScore ?? 0
    return {
      topicSlug,
      points: data.points,
      maxPoints: data.maxPoints,
      passingScore: topicPassingScore,
      passed: data.points >= topicPassingScore,
    }
  })

  // Lapisan 3: putusan lulus (khusus paket lengkap; paket per materi menilai poin tanpa status lulus)
  const passed = packageType === 'topic'
    ? null
    : topics.every((t) => t.passed === true) && (config.totalPassingScore === undefined || points >= config.totalPassingScore)

  // sections & personality (sama dengan standard)
  const correct = reviews.filter((review) => review.isCorrect === true).length
  const total = reviews.length
  const score = maxPoints ? Math.round((points / maxPoints) * 100) : null
  const sections = buildSections(reviews)
  const personality = buildPersonality()

  return {
    score,
    correct,
    total,
    unanswered: reviews.filter((review) => review.selectedAnswer === null).length,
    passed,
    passingScore,
    sections,
    personality,
    reviews,
    points,
    maxPoints,
    topics,
    subtopics,
  }
}

function buildSections(reviews: QuestionReview[]) {
  const sectionIds = Array.from(new Set(reviews.map((r) => r.sectionId)))
  return sectionIds.map((sectionId) => {
    const values = reviews.filter((review) => review.sectionId === sectionId)
    const sectionCorrect = values.filter((review) => review.isCorrect === true).length
    const sectionEarned = values.reduce((sum, review) => sum + review.scoreAwarded, 0)
    const sectionMaximum = values.reduce((sum, review) => sum + review.maxScore, 0)
    return {
      id: sectionId,
      title: values[0]?.sectionTitle ?? '',
      correct: sectionCorrect,
      total: values.length,
      score: sectionMaximum ? Math.round((sectionEarned / sectionMaximum) * 100) : null,
    }
  })
}

function buildPersonality() {
  return []
}

/**
 * Menilai jawaban peserta terhadap konten soal.
 *
 * - Tanpa scoringConfig (null): profile standard, identik dengan logika lama.
 * - Dengan scoringConfig.profile === 'skd_cpns': menambahkan result.points,
 *   result.maxPoints, dan result.topics[].
 *
 * Scoring hanya membaca data dari content (snapshot attempt), bukan tabel exam.
 */
export function scoreTryoutContent(
  content: TryoutSectionContent[],
  passingScore: number,
  answers: Record<string, string>,
  scoringConfig: TryoutScoringConfig | null,
): TryoutScoreResult
export function scoreTryoutContent(
  content: TryoutSectionContent[],
  passingScore: number,
  answers: Record<string, string>,
): StandardResult
export function scoreTryoutContent(
  content: TryoutSectionContent[],
  passingScore: number,
  answers: Record<string, string>,
  scoringConfig: TryoutScoringConfig | null = null,
): TryoutScoreResult {
  const reviews = content.flatMap((section) =>
    section.questions.map((question) => scoreQuestion(section, question, answers[question.id] ?? null, scoringConfig)),
  )

  if (scoringConfig?.profile === 'skd_cpns') {
    return buildSkdResult(content, reviews, scoringConfig, passingScore)
  }

  // Profile standard: logika lama persis
  const correct = reviews.filter((review) => review.isCorrect === true).length
  const total = reviews.length
  const earnedPoints = reviews.reduce((sum, review) => sum + review.scoreAwarded, 0)
  const maximumPoints = reviews.reduce((sum, review) => sum + review.maxScore, 0)
  const score = maximumPoints ? Math.round((earnedPoints / maximumPoints) * 100) : null
  const sections = buildSections(reviews)
  const personality = buildPersonality()

  return {
    score,
    correct,
    total,
    unanswered: reviews.filter((review) => review.selectedAnswer === null).length,
    passed: score === null ? null : score >= passingScore,
    passingScore,
    sections,
    personality,
    reviews,
  }
}
