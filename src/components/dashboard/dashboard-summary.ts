type ApplicationLike = { stage: string; outcome: string }

export function summarizeApplications(applications: ApplicationLike[] | null) {
  const sent = applications?.filter(item => item.stage !== 'saved') ?? null
  return {
    sentApplications: sent?.length ?? null,
    activeApplications: sent?.filter(item => item.outcome === 'active').length ?? null,
  }
}

const FOLLOW_UP_STAGES = new Set(['assessment', 'interview', 'offer'])

export function summarizeInterviewApplications(
  applications: ApplicationLike[] | null,
): number | null {
  if (!applications) return null
  return applications.filter(
    item => item.stage !== 'saved' && item.outcome === 'active' && FOLLOW_UP_STAGES.has(item.stage),
  ).length
}

export type ApplicationPipeline = {
  sent: number
  applied: number
  assessment: number
  interview: number
  offer: number
}

/** Jumlah lamaran per tahap saat ini. null bila data gagal dimuat atau belum ada lamaran terkirim. */
export function summarizeApplicationPipeline(applications: ApplicationLike[] | null): ApplicationPipeline | null {
  if (!applications) return null
  const sent = applications.filter(item => item.stage !== 'saved')
  if (sent.length === 0) return null
  return {
    sent: sent.length,
    applied: sent.filter(item => item.stage === 'applied' || item.stage === 'screening').length,
    assessment: sent.filter(item => item.stage === 'assessment').length,
    interview: sent.filter(item => item.stage === 'interview').length,
    offer: sent.filter(item => item.stage === 'offer').length,
  }
}

export type ScoreLabel = 'Sangat baik' | 'Cukup baik' | 'Perlu perbaikan'

export function scoreLabel(score: number): ScoreLabel {
  if (score >= 75) return 'Sangat baik'
  if (score >= 60) return 'Cukup baik'
  return 'Perlu perbaikan'
}

export type ScoreTrend = {
  latest: number
  /** Selisih dengan skor sebelumnya. null bila baru ada satu skor. */
  delta: number | null
  /** Maksimal 5 skor, urut lama ke baru. */
  trend: number[]
}

/** @param scoresNewestFirst skor analisis selesai, terbaru di depan. */
export function summarizeScoreTrend(scoresNewestFirst: number[]): ScoreTrend | null {
  const scores = scoresNewestFirst.filter(score => Number.isFinite(score)).slice(0, 5)
  if (scores.length === 0) return null
  return {
    latest: scores[0]!,
    delta: scores.length > 1 ? scores[0]! - scores[1]! : null,
    trend: [...scores].reverse(),
  }
}

export function coursePercent(done: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(done) || done <= 0) return 0
  return Math.min(100, Math.round((done / total) * 100))
}

export type TimeOfDay = 'pagi' | 'siang' | 'sore' | 'malam'

export function wibTimeOfDay(now = new Date()): TimeOfDay {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(now)) % 24
  if (hour >= 4 && hour <= 10) return 'pagi'
  if (hour >= 11 && hour <= 14) return 'siang'
  if (hour >= 15 && hour <= 17) return 'sore'
  return 'malam'
}

export type PrimaryAction = {
  kind: 'resume_analysis' | 'continue_tryout' | 'improve_cv' | 'continue_course'
  title: string
  description: string
  href: string
  ctaLabel: string
}

/**
 * Satu langkah berikutnya yang paling penting. null bila tidak ada yang mendesak;
 * kartu CV dan akses cepat sudah menyediakan ajakan umum.
 */
export function resolvePrimaryAction(input: {
  activeAnalysisId: string | null
  tryoutInProgress: { examTitle: string; href: string } | null
  latestAnalysis: { id: string; score: number | null } | null
  course: { title: string; href: string; percent: number } | null
}): PrimaryAction | null {
  if (input.activeAnalysisId) {
    return {
      kind: 'resume_analysis',
      title: 'Lanjutkan analisis CV',
      description: 'Analisismu belum selesai. Cek statusnya dan lanjutkan dari sini.',
      href: `/dashboard/analisis/${input.activeAnalysisId}`,
      ctaLabel: 'Lihat progres',
    }
  }
  if (input.tryoutInProgress) {
    return {
      kind: 'continue_tryout',
      title: `Lanjutkan ${input.tryoutInProgress.examTitle}`,
      description: 'Waktu pengerjaan tetap berjalan. Selesaikan sebelum waktunya habis.',
      href: input.tryoutInProgress.href,
      ctaLabel: 'Lanjutkan tryout',
    }
  }
  const latest = input.latestAnalysis
  if (latest && latest.score !== null && latest.score < 60) {
    return {
      kind: 'improve_cv',
      title: 'Perbaiki CV kamu',
      description: 'Ikuti saran di laporan terakhir, lalu analisis ulang untuk melihat kenaikan skornya.',
      href: `/dashboard/analisis/${latest.id}`,
      ctaLabel: 'Lihat saran',
    }
  }
  if (input.course && input.course.percent < 100) {
    return {
      kind: 'continue_course',
      title: `Lanjutkan kelas ${input.course.title}`,
      description: `${input.course.percent}% materi sudah selesai. Lanjutkan dari materi terakhir.`,
      href: input.course.href,
      ctaLabel: 'Lanjut belajar',
    }
  }
  return null
}

const APPLICATION_STAGE_LABELS: Record<string, string> = {
  saved: 'Disimpan',
  applied: 'Dikirim',
  screening: 'Screening',
  assessment: 'Tes',
  interview: 'Interview',
  offer: 'Offer',
}

export function formatApplicationStageLabel(stage: string, outcome?: string | null): string {
  if (outcome === 'accepted') return 'Diterima'
  if (outcome === 'rejected') return 'Ditolak'
  if (outcome === 'withdrawn') return 'Dibatalkan'
  return APPLICATION_STAGE_LABELS[stage] ?? 'Aktif'
}

export type UserActivityKind = 'analysis' | 'resume' | 'tryout' | 'application' | 'course'

export type UserActivityItem = {
  id: string
  kind: UserActivityKind
  title: string
  subtitle: string
  badge: string
  href: string
  ctaLabel: string
  timestampMs: number
  dateLabel: string
}

/** Urutkan aktivitas lintas fitur dari yang paling baru dan batasi jumlah tampilannya. */
export function sortRecentActivities(items: UserActivityItem[], limit = 5): UserActivityItem[] {
  return [...items]
    .filter(item => Number.isFinite(item.timestampMs) && item.timestampMs > 0)
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, Math.max(0, limit))
}
