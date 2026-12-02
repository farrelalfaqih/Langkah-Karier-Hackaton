import type { ResumeContent } from '@/features/resume-builder/types'
import type { TodoKind, TodoSource } from '../schemas/todo.schema'

const ACTION_VERBS_REGEX =
  /\b(mengelola|membangun|merancang|meningkatkan|mengembangkan|mengoptimalkan|memimpin|menganalisis|menyusun|mengurangi|meluncurkan|mengimplementasikan|mengkoordinasikan|menangani|mencapai|menghasilkan|mengaudit|mempercepat|menghemat|led|built|created|designed|developed|improved|increased|reduced|launched|managed|implemented|analyzed|coordinated|delivered|achieved|optimized|automated)\b/i

const METRIC_REGEX = /(\d+([.,]\d+)?\s*(%|persen|ribu|juta|miliar|x|kali|orang|pengguna|klien|proyek|jam|hari|minggu|bulan|tahun|rp\b|usd\b|\$)|\b\d{2,}\b)/i

/**
 * Evaluasi cepat apakah deskripsi pengalaman perlu diperkuat agar lebih berdampak
 * (belum memiliki kata kerja aktif yang kuat atau belum mencantumkan angka/metrik hasil).
 */
export function evaluateExperienceBulletNeedsFix(description: string): {
  needsFix: boolean
  hasActionVerb: boolean
  hasMetric: boolean
  reason: string
} {
  const trimmed = description.trim()
  if (trimmed.length < 30) {
    return {
      needsFix: true,
      hasActionVerb: ACTION_VERBS_REGEX.test(trimmed),
      hasMetric: METRIC_REGEX.test(trimmed),
      reason: 'Deskripsi masih terlalu singkat — tambahkan tugas utama dan hasil yang dicapai.',
    }
  }

  const hasActionVerb = ACTION_VERBS_REGEX.test(trimmed)
  const hasMetric = METRIC_REGEX.test(trimmed)

  if (!hasActionVerb && !hasMetric) {
    return {
      needsFix: true,
      hasActionVerb,
      hasMetric,
      reason: 'Tambahkan kata kerja aktif dan hasil terukur (angka, %, atau dampak nyata).',
    }
  }

  if (!hasMetric) {
    return {
      needsFix: true,
      hasActionVerb,
      hasMetric,
      reason: 'Tambahkan angka atau dampak terukur agar kontribusimu lebih meyakinkan.',
    }
  }

  return {
    needsFix: false,
    hasActionVerb,
    hasMetric,
    reason: '',
  }
}

/** Aturan tunggal penyelesaian tugas `fix_cv_bullet`: harus lolos evaluator dampak & metrik. */
export function isBulletFixed(exp: { description: string }): boolean {
  return !evaluateExperienceBulletNeedsFix(exp.description).needsFix
}

export interface MissingResumeSection {
  key: 'target' | 'personal' | 'summary' | 'experiences' | 'education' | 'skills'
  label: string
  step: number
  helper: string
}

export function findMissingCoreResumeSections(content: ResumeContent): MissingResumeSection[] {
  const missing: MissingResumeSection[] = []

  if (!content.target.role.trim()) {
    missing.push({
      key: 'target',
      label: 'Target Posisi',
      step: 2,
      helper: 'Tentukan target posisi agar CV dan saran AI tepat sasaran.',
    })
  }
  if (!content.personal.fullName.trim() || !content.personal.email.trim()) {
    missing.push({
      key: 'personal',
      label: 'Data Kontak Utama',
      step: 3,
      helper: 'Lengkapi nama lengkap dan email yang bisa dihubungi rekruter.',
    })
  }
  if (content.experiences.length === 0) {
    missing.push({
      key: 'experiences',
      label: 'Pengalaman Kerja atau Magang',
      step: 3,
      helper: 'Tambahkan pengalaman kerja, magang, atau peran relevan.',
    })
  }
  if (!content.summary.trim()) {
    missing.push({
      key: 'summary',
      label: 'Ringkasan Profil',
      step: 3,
      helper: 'Tulis ringkasan 2–3 kalimat tentang kekuatan utamamu.',
    })
  }
  if (content.education.length === 0) {
    missing.push({
      key: 'education',
      label: 'Riwayat Pendidikan',
      step: 3,
      helper: 'Cantumkan pendidikan terakhir atau program studi yang relevan.',
    })
  }
  if (content.skills.length === 0) {
    missing.push({
      key: 'skills',
      label: 'Daftar Keahlian (Skills)',
      step: 3,
      helper: 'Tambahkan minimal 3–5 keahlian utama sesuai posisi tujuan.',
    })
  }

  return missing
}

/**
 * Urutan prioritas pemilihan Fokus Hari Ini (Stage 3):
 * 1. Onboarding (untuk pengguna baru)
 * 2. Tenggat / jadwal mendesak (`follow_up`, `tryout_weekly`)
 * 3. Dampak tinggi (`import_analysis`, `fix_cv_bullet`)
 * 4. Melengkapi bagian CV (`complete_cv`)
 * 5. Review sub-materi Tryout (`review_tryout`)
 */
export function focusKindWeight(kind: TodoKind): number {
  switch (kind) {
    case 'onboarding':
      return 100
    case 'user_feature_target':
      return 150
    case 'follow_up':
      return 200
    case 'tryout_weekly':
      return 250
    case 'import_analysis':
      return 300
    case 'analysis_checklist':
      return 325
    case 'fix_cv_bullet':
      return 350
    case 'learning_continue':
      return 375
    case 'complete_cv':
      return 400
    case 'review_tryout':
      return 450
    case 'manual':
    default:
      return 900
  }
}

export interface SelectableFocusCandidate {
  id: string
  source: TodoSource
  kind: TodoKind
  priority: boolean
  meta: Record<string, unknown> | null
  createdAt: Date
}

/**
 * Memilih paling banyak `limit` tugas pintar untuk ditampilkan hari ini,
 * mengurutkan onboarding -> tenggat -> dampak, dengan maksimal 2 tugas dari `source` sama.
 */
export function selectDailyFocusCandidates<T extends SelectableFocusCandidate>(
  candidates: T[],
  limit: number,
  existingPickedSourceCounts: Partial<Record<TodoSource, number>> = {},
): T[] {
  if (limit <= 0 || candidates.length === 0) return []

  const sorted = [...candidates].sort((a, b) => {
    const wa = focusKindWeight(a.kind)
    const wb = focusKindWeight(b.kind)
    if (wa !== wb) return wa - wb

    const ra = typeof a.meta?.priorityRank === 'number' ? a.meta.priorityRank : 100
    const rb = typeof b.meta?.priorityRank === 'number' ? b.meta.priorityRank : 100
    if (ra !== rb) return ra - rb

    if (a.priority !== b.priority) return a.priority ? -1 : 1
    return a.createdAt.getTime() - b.createdAt.getTime()
  })

  const picked: T[] = []
  const sourceCounts: Record<string, number> = { ...existingPickedSourceCounts }

  for (const item of sorted) {
    if (picked.length >= limit) break
    const count = sourceCounts[item.source] ?? 0
    if (count >= 2) continue
    picked.push(item)
    sourceCounts[item.source] = count + 1
  }

  return picked
}
