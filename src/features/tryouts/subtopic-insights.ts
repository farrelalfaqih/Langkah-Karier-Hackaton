import type { SkdResult, SkdSubtopicResult } from './scoring'
import { SKD_SUBTOPICS, type SkdSubtopic } from './subtopics'

export const MIN_QUESTIONS_FOR_INSIGHT = 3

/**
 * Batas evaluasi heuristik untuk status sub-materi (bukan standar resmi pemerintah/BKN).
 * Nilai (value) dihitung dari rasio poin yang diperoleh terhadap poin maksimal (0..1).
 *
 * Pada TKP, setiap opsi bernilai minimal 1 poin (20%), sehingga rata-rata 3.5 poin (=70%)
 * dijadikan batas bawah "Cukup".
 */
export const INSIGHT_THRESHOLDS = {
  twk: { weak: 0.50, strong: 0.75 },
  tiu: { weak: 0.50, strong: 0.75 },
  tkp: { weak: 0.70, strong: 0.85 },
} as const

export type InsightAxis = {
  key: string
  label: string
  points: number
  maxPoints: number
  totalQuestions: number
  value: number // 0..1
  displayValue: string
  isWeakest: boolean
  sortOrder: number
}

export type SubtopicStatus = 'Perlu dilatih' | 'Cukup' | 'Kuat'

export type SubtopicImprovement = {
  subtopicSlug: string
  name: string
  groupName?: string | null
  topicSlug: string
  points: number
  maxPoints: number
  totalQuestions: number
  value: number
  displayValue: string
  status: SubtopicStatus
  sortOrder: number
}

export type LimitedDataSubtopic = {
  subtopicSlug: string
  name: string
  totalQuestions: number
  topicSlug: string
}

export type SubtopicBarItem = {
  subtopicSlug: string
  name: string
  groupName?: string | null
  displayLabel: string
  topicSlug: string
  points: number
  maxPoints: number
  correct: number
  answered: number
  unanswered: number
  total: number
  value: number
  displayValue: string
  percentage: number
  status: SubtopicStatus
  colorClass: string
}

export type TopicInsight = {
  topicSlug: 'twk' | 'tiu' | 'tkp'
  topicName: string
  passed: boolean | null
  passingScore: number | null
  points: number
  maxPoints: number
  mode: 'radar' | 'list'
  axes: InsightAxis[]
  improvements: SubtopicImprovement[]
  limitedData: LimitedDataSubtopic[]
  barItems: SubtopicBarItem[]
  unansweredCount: number
}

export type SubtopicInsightsResult = {
  topics: TopicInsight[]
}

const TOPIC_NAMES: Record<string, string> = {
  twk: 'Tes Wawasan Kebangsaan (TWK)',
  tiu: 'Tes Intelegensia Umum (TIU)',
  tkp: 'Tes Karakteristik Pribadi (TKP)',
}

const TOPIC_SORT: Record<string, number> = {
  twk: 1,
  tiu: 2,
  tkp: 3,
}

const NUMBER_FORMATTER_ID = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function formatDisplayValue(topicSlug: string, value: number): string {
  if (topicSlug === 'tkp') {
    const avgScore = value * 5
    return `${NUMBER_FORMATTER_ID.format(avgScore)} dari 5`
  }
  return `${Math.round(value * 100)}%`
}

function resolveSubtopicStatus(topicSlug: 'twk' | 'tiu' | 'tkp', value: number): SubtopicStatus {
  const threshold = INSIGHT_THRESHOLDS[topicSlug]
  if (value < threshold.weak) return 'Perlu dilatih'
  if (value >= threshold.strong) return 'Kuat'
  return 'Cukup'
}

/**
 * Membangun model analisis radar & sub-materi dari hasil ujian SKD.
 * Fungsi murni, tanpa dependensi UI.
 */
export function buildSubtopicInsights(
  result: SkdResult,
  customTaxonomy: readonly SkdSubtopic[] = SKD_SUBTOPICS,
): SubtopicInsightsResult {
  const subtopicMap = new Map<string, SkdSubtopicResult>()
  if (result.subtopics) {
    for (const sub of result.subtopics) {
      if (sub.subtopicSlug) {
        subtopicMap.set(sub.subtopicSlug, sub)
      }
    }
  }

  // Siapkan analisis untuk masing-masing topik yang ada di result.topics
  const insights: TopicInsight[] = (['twk', 'tiu', 'tkp'] as const)
    .map((topicSlug) => {
      const topicMeta = result.topics.find((t) => t.topicSlug === topicSlug)
      if (!topicMeta) return null

      const topicSubtopics = customTaxonomy.filter((s) => s.topicSlug === topicSlug)
      const limitedData: LimitedDataSubtopic[] = []
      const eligibleImprovements: SubtopicImprovement[] = []

      // 1. Kumpulkan data sub-materi individual untuk improvements & limitedData
      for (const taxonomyItem of topicSubtopics) {
        const itemResult = subtopicMap.get(taxonomyItem.slug)
        const total = itemResult?.total ?? 0

        if (total < MIN_QUESTIONS_FOR_INSIGHT) {
          if (total > 0) {
            limitedData.push({
              subtopicSlug: taxonomyItem.slug,
              name: taxonomyItem.name,
              totalQuestions: total,
              topicSlug,
            })
          }
        } else if (itemResult && itemResult.maxPoints > 0) {
          const value = Math.max(0, Math.min(1, itemResult.points / itemResult.maxPoints))
          eligibleImprovements.push({
            subtopicSlug: taxonomyItem.slug,
            name: taxonomyItem.name,
            groupName: taxonomyItem.groupName ?? null,
            topicSlug,
            points: itemResult.points,
            maxPoints: itemResult.maxPoints,
            totalQuestions: total,
            value,
            displayValue: formatDisplayValue(topicSlug, value),
            status: resolveSubtopicStatus(topicSlug, value),
            sortOrder: taxonomyItem.sortOrder,
          })
        }
      }

      // 2. Bangun sumbu (axes)
      const rawAxes: Array<Omit<InsightAxis, 'isWeakest'>> = []

      if (topicSlug === 'tiu') {
        // TIU dikelompokkan menjadi 3 sumbu sesuai urutan resmi: Verbal, Numerik, Figural
        const groups: Array<{ key: 'verbal' | 'numerik' | 'figural'; label: string; sortOrder: number }> = [
          { key: 'verbal', label: 'Verbal', sortOrder: 1 },
          { key: 'numerik', label: 'Numerik', sortOrder: 2 },
          { key: 'figural', label: 'Figural', sortOrder: 3 },
        ]

        for (const grp of groups) {
          const subsInGroup = topicSubtopics.filter((s) => s.groupSlug === grp.key)
          let grpPoints = 0
          let grpMaxPoints = 0
          let grpTotal = 0

          for (const s of subsInGroup) {
            const subRes = subtopicMap.get(s.slug)
            if (subRes) {
              grpPoints += subRes.points
              grpMaxPoints += subRes.maxPoints
              grpTotal += subRes.total
            }
          }

          if (grpTotal >= MIN_QUESTIONS_FOR_INSIGHT && grpMaxPoints > 0) {
            const value = Math.max(0, Math.min(1, grpPoints / grpMaxPoints))
            rawAxes.push({
              key: grp.key,
              label: grp.label,
              points: grpPoints,
              maxPoints: grpMaxPoints,
              totalQuestions: grpTotal,
              value,
              displayValue: formatDisplayValue(topicSlug, value),
              sortOrder: grp.sortOrder,
            })
          }
        }
      } else {
        // TWK dan TKP: sumbu adalah masing-masing sub-materi
        for (const s of topicSubtopics) {
          const subRes = subtopicMap.get(s.slug)
          const total = subRes?.total ?? 0
          if (total >= MIN_QUESTIONS_FOR_INSIGHT && subRes && subRes.maxPoints > 0) {
            const value = Math.max(0, Math.min(1, subRes.points / subRes.maxPoints))
            rawAxes.push({
              key: s.slug,
              label: s.name,
              points: subRes.points,
              maxPoints: subRes.maxPoints,
              totalQuestions: total,
              value,
              displayValue: formatDisplayValue(topicSlug, value),
              sortOrder: s.sortOrder,
            })
          }
        }
      }

      // Urutkan sumbu berdasarkan sortOrder alami
      rawAxes.sort((a, b) => a.sortOrder - b.sortOrder)

      // Cari titik terlemah (value terendah; seri diputus oleh sortOrder terkecil)
      let weakestKey: string | null = null
      if (rawAxes.length > 0) {
        const sortedByWeakness = [...rawAxes].sort((a, b) => {
          if (Math.abs(a.value - b.value) > 1e-6) {
            return a.value - b.value
          }
          return a.sortOrder - b.sortOrder
        })
        weakestKey = sortedByWeakness[0]?.key ?? null
      }

      const axes: InsightAxis[] = rawAxes.map((a) => ({
        ...a,
        isWeakest: a.key === weakestKey,
      }))

      // Mode: minimal 3 sumbu untuk menggambar poligon radar
      const mode: 'radar' | 'list' = axes.length >= 3 ? 'radar' : 'list'

      // Improvements: urutkan dari yang terlemah, ambil maks 3
      eligibleImprovements.sort((a, b) => {
        if (Math.abs(a.value - b.value) > 1e-6) {
          return a.value - b.value
        }
        return a.sortOrder - b.sortOrder
      })
      const improvements = eligibleImprovements.slice(0, 3)

      // Bangun barItems untuk Peta Kemampuan: terurut dari yang paling lemah di posisi paling atas
      const barItems: SubtopicBarItem[] = []
      let unansweredCount = 0

      for (const taxonomyItem of topicSubtopics) {
        const itemResult = subtopicMap.get(taxonomyItem.slug)
        const total = itemResult?.total ?? 0
        if (total === 0 || !itemResult) continue

        unansweredCount += itemResult.unanswered
        const value = itemResult.maxPoints > 0 ? Math.max(0, Math.min(1, itemResult.points / itemResult.maxPoints)) : 0
        const displayLabel = taxonomyItem.groupName ? `${taxonomyItem.groupName} – ${taxonomyItem.name}` : taxonomyItem.name
        const status = resolveSubtopicStatus(topicSlug, value)

        let colorClass = 'bg-emerald-500'
        if (status === 'Perlu dilatih') colorClass = 'bg-rose-500'
        else if (status === 'Cukup') colorClass = 'bg-amber-500'

        barItems.push({
          subtopicSlug: taxonomyItem.slug,
          name: taxonomyItem.name,
          groupName: taxonomyItem.groupName ?? null,
          displayLabel,
          topicSlug,
          points: itemResult.points,
          maxPoints: itemResult.maxPoints,
          correct: itemResult.correct,
          answered: itemResult.answered,
          unanswered: itemResult.unanswered,
          total,
          value,
          displayValue: formatDisplayValue(topicSlug, value),
          percentage: Math.round(value * 100),
          status,
          colorClass,
        })
      }

      // Urutkan barItems: nilai terlemah di atas
      barItems.sort((a, b) => {
        if (Math.abs(a.value - b.value) > 1e-6) {
          return a.value - b.value
        }
        return a.subtopicSlug.localeCompare(b.subtopicSlug)
      })

      return {
        topicSlug,
        topicName: TOPIC_NAMES[topicSlug] || topicSlug.toUpperCase(),
        passed: topicMeta.passed,
        passingScore: topicMeta.passingScore,
        points: topicMeta.points,
        maxPoints: topicMeta.maxPoints,
        mode,
        axes,
        improvements,
        limitedData,
        barItems,
        unansweredCount,
      }
    })
    .filter((t): t is TopicInsight => t !== null)

  // Urutkan topik: yang BELUM mencapai ambang (passed === false) lebih dulu,
  // lalu passed === true, lalu tanpa status lulus (passed === null) sesuai urutan TWK -> TIU -> TKP.
  const rankPassed = (value: boolean | null) => (value === false ? 0 : value === true ? 1 : 2)
  insights.sort((a, b) => {
    const passedDiff = rankPassed(a.passed) - rankPassed(b.passed)
    if (passedDiff !== 0) {
      return passedDiff
    }
    return (TOPIC_SORT[a.topicSlug] || 0) - (TOPIC_SORT[b.topicSlug] || 0)
  })

  return { topics: insights }
}
