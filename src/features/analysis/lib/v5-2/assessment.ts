import type {
  V52ArcEvidence,
  V52CareerLevel,
  V52CvStatus,
  V52EntryType,
  V52EvidenceSummary,
  V52Finding,
  V52RoleFitResult,
  V52UniversalQuestionId,
} from '../../schemas/analysis-v5-2.schema'

/**
 * Penilaian deterministik V5.2 (master Bagian 6, 7, 12, 24). Fungsi murni, tanpa LLM.
 */

export type EvidenceClarity = 'clear' | 'partial' | 'unclear'
export type ArcPart = 'action' | 'result' | 'context'

function hasConcreteResult(arc: V52ArcEvidence): boolean {
  return arc.results.some((result) => result.type !== 'learning')
}

/** Master Bagian 12. Learning saja tidak pernah membuat entry `clear`. */
export function computeEvidenceClarity(arc: V52ArcEvidence): EvidenceClarity {
  if (arc.action.status === 'missing') return 'unclear'
  if (arc.action.status === 'clear' && (hasConcreteResult(arc) || arc.context.status === 'clear')) return 'clear'
  return 'partial'
}

export function findMissingParts(arc: V52ArcEvidence): ArcPart[] {
  const missing: ArcPart[] = []
  if (arc.action.status !== 'clear') missing.push('action')
  if (!hasConcreteResult(arc)) missing.push('result')
  if (arc.context.status !== 'clear') missing.push('context')
  return missing
}

/**
 * Master Bagian 7 dan 21. Pertanyaan dipilih dari bagian ARC yang belum jelas, bukan dari bidang.
 * Maksimal dua pertanyaan. Bagian yang paling mendasar (action) didahulukan.
 */
export function selectQuestionIds(arc: V52ArcEvidence): V52UniversalQuestionId[] {
  const ids: V52UniversalQuestionId[] = []
  if (arc.action.status === 'missing') ids.push('action_own_part')
  else if (arc.action.status === 'partial') ids.push(arc.action.methods.length === 0 ? 'action_method' : 'action_own_part')
  if (!hasConcreteResult(arc)) {
    ids.push('result_output', 'result_measure')
  }
  if (arc.context.status === 'missing') ids.push('context_who')
  else if (arc.context.status === 'partial') ids.push('context_scope')
  // Hasil baru berupa output: tanyakan apakah dipakai, untuk memperkuat (bukan kekurangan).
  const onlyOutput = arc.results.length > 0 && arc.results.every((result) => result.type === 'output' || result.type === 'learning')
  if (hasConcreteResult(arc) && onlyOutput) ids.push('result_usage')
  return [...new Set(ids)].slice(0, 2)
}

export function summarizeEvidence(clarities: readonly EvidenceClarity[]): V52EvidenceSummary {
  return {
    activityEntries: clarities.length,
    clear: clarities.filter((value) => value === 'clear').length,
    partial: clarities.filter((value) => value === 'partial').length,
    unclear: clarities.filter((value) => value === 'unclear').length,
  }
}

/**
 * Master Bagian 24. Aturan pertama yang cocok dipakai.
 * `primaryClarities` = kejelasan entry utama (bukan pendukung).
 */
export function computeCvStatus(input: {
  summary: V52EvidenceSummary
  findings: ReadonlyArray<Pick<V52Finding, 'category' | 'severity'>>
  primaryClarities: readonly EvidenceClarity[]
}): V52CvStatus {
  const { summary, findings } = input
  if (findings.some((finding) => finding.category === 'parse' && finding.severity === 'critical')) return 'document_issue'
  if (summary.activityEntries === 0 || summary.unclear * 2 >= summary.activityEntries) return 'needs_major_revision'
  if (findings.some((finding) => finding.severity === 'high') || summary.clear * 2 < summary.activityEntries) {
    return 'needs_focused_revision'
  }
  const primary = input.primaryClarities.length > 0 ? input.primaryClarities : ['partial' as const]
  const primaryAllClear = primary.every((value) => value === 'clear')
  const noHighOrMedium = !findings.some((finding) => finding.severity === 'high' || finding.severity === 'medium')
  if (primaryAllClear && noHighOrMedium) return 'strong_and_ready'
  return 'strong_needs_polish'
}

export const CV_STATUS_LABEL: Record<V52CvStatus, string> = {
  strong_and_ready: 'Siap digunakan',
  strong_needs_polish: 'Fondasi kuat, perlu dirapikan',
  needs_focused_revision: 'Perlu beberapa perbaikan penting',
  needs_major_revision: 'Perlu disusun ulang',
  document_issue: 'Dokumen perlu diperbaiki',
}

/** "4 dari 6 pengalaman sudah jelas kontribusinya · 2 perlu diperjelas" */
export function formatEvidenceSummary(summary: V52EvidenceSummary): string {
  if (summary.activityEntries === 0) return 'Belum ada pengalaman yang bisa dinilai.'
  const rest = summary.partial + summary.unclear
  const head = `${summary.clear} dari ${summary.activityEntries} pengalaman sudah jelas kontribusinya`
  return rest > 0 ? `${head} · ${rest} perlu diperjelas` : head
}

// ---------- kewajaran Level Karier (master Bagian 6) ----------

export function isSevereRoleMismatch(
  roleFit: Pick<V52RoleFitResult, 'tooBroad' | 'requirements'> | null,
): boolean {
  if (!roleFit || roleFit.tooBroad || roleFit.requirements.length < 3) return false
  const provenCount = roleFit.requirements.filter((r) => r.match === 'proven').length
  const notShownCount = roleFit.requirements.filter((r) => r.match === 'not_shown').length
  return provenCount === 0 || notShownCount * 2 > roleFit.requirements.length
}

const MONTHS: Record<string, number> = {
  jan: 0, januari: 0, january: 0, januray: 0, feb: 1, februari: 1, february: 1, febuary: 1, mar: 2, maret: 2, march: 2,
  apr: 3, april: 3, mei: 4, may: 4, jun: 5, juni: 5, june: 5, jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, agus: 7, agust: 7, agustus: 7, aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9, nov: 10, november: 10, des: 11, desember: 11, dec: 11, december: 11,
}
const PRESENT = /\b(?:sekarang|saat\s+ini|kini|present|current|now|today)\b/i

/** Rentang bulan absolut (tahun*12+bulan) dari teks tanggal. null bila tidak terbaca. */
export function parseDateRange(text: string | null | undefined, now: Date = new Date()): [number, number] | null {
  if (!text) return null
  const tokens = [...text.toLowerCase().matchAll(/([a-z]{3,9})?\.?\s*((?:19|20)\d{2})|(\d{1,2})\s*[/.-]\s*((?:19|20)\d{2})/g)]
  const points = tokens
    .map((match) => {
      if (match[4]) return { value: Number(match[4]) * 12 + Math.max(0, Math.min(11, Number(match[3]) - 1)), hasMonth: true }
      const hasMonth = Boolean(match[1] && MONTHS[match[1]] !== undefined)
      return { value: Number(match[2]) * 12 + (hasMonth ? MONTHS[match[1]!]! : 0), hasMonth }
    })
    .filter((point) => Number.isFinite(point.value))
  if (points.length === 0) return null
  const start = points[0]!.value
  if (PRESENT.test(text)) {
    const end = now.getUTCFullYear() * 12 + now.getUTCMonth() + 1
    return end > start ? [start, end] : null
  }
  if (points.length === 1) return [start, start + (points[0]!.hasMonth ? 1 : 12)]
  const last = points[points.length - 1]!
  // "Jan 2020 - Des 2021" menghitung bulan terakhir; "2020 - 2022" = selisih tahun.
  const end = last.value + (last.hasMonth ? 1 : 0)
  return end > start ? [start, end] : null
}

/** Total tahun kerja tanpa menghitung rentang yang tumpang tindih dua kali. */
export function totalWorkYears(dateRanges: ReadonlyArray<string | null>, now: Date = new Date()): number | null {
  const ranges = dateRanges.map((value) => parseDateRange(value, now)).filter((value): value is [number, number] => value !== null)
  if (ranges.length === 0) return null
  ranges.sort((a, b) => a[0] - b[0])
  let months = 0
  let [curStart, curEnd] = ranges[0]!
  for (const [start, end] of ranges.slice(1)) {
    if (start <= curEnd) curEnd = Math.max(curEnd, end)
    else { months += curEnd - curStart; curStart = start; curEnd = end }
  }
  months += curEnd - curStart
  return Math.round((months / 12) * 10) / 10
}

/** Rentang wajar per level; sengaja longgar supaya catatan hanya muncul untuk selisih yang jelas. */
const LEVEL_RANGE: Record<V52CareerLevel, [number, number]> = {
  internship: [0, 2],
  fresh_graduate: [0, 2.5],
  junior: [0.5, 5],
  mid_level: [2, 12],
  senior: [5, Infinity],
}

export const LEVEL_NOTE = 'Level Karier yang dipilih berbeda dengan pengalaman kerja di CV. Ubah jika perlu.'

/** Catatan lembut, tidak pernah mengganti pilihan pengguna. null bila wajar atau tidak terhitung. */
export function careerLevelNote(level: V52CareerLevel, workYears: number | null): string | null {
  if (workYears === null) return null
  const [min, max] = LEVEL_RANGE[level]
  return workYears < min || workYears > max ? LEVEL_NOTE : null
}

// ---------- keterbacaan tulisan (master Bagian 11.4) ----------

export const LONG_BULLET_CHARS = 220
export const LONG_PARAGRAPH_SENTENCES = 3
/** Paragraf 2 kalimat pun sulit dipindai jika panjang. */
export const LONG_PARAGRAPH_WORDS = 40
export const LONG_SENTENCE_WORDS = 30

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9])/).map((part) => part.trim()).filter((part) => part.length > 3)
}

export function countSentences(text: string): number {
  return text.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9])/).map((part) => part.trim()).filter((part) => part.length > 3).length
}

export function assessWriting(input: { format: 'bullets' | 'paragraph'; units: readonly string[] }): {
  readiness: 'ready' | 'needs_editing'
  longParagraph: boolean
  longBullets: number
} {
  const joined = input.units.join(' ')
  const longParagraph = input.format === 'paragraph' && (
    countSentences(joined) >= LONG_PARAGRAPH_SENTENCES
    || countWords(joined) >= LONG_PARAGRAPH_WORDS
    || splitSentences(joined).some((sentence) => countWords(sentence) >= LONG_SENTENCE_WORDS)
  )
  const longBullets = input.format === 'bullets' ? input.units.filter((unit) => unit.length > LONG_BULLET_CHARS).length : 0
  return { readiness: longParagraph || longBullets > 0 ? 'needs_editing' : 'ready', longParagraph, longBullets }
}

/** Entry aktivitas yang diprioritaskan: bukan organisasi/volunteer bila ada pengalaman kerja. */
export function isPrimaryEntry(entryType: V52EntryType, hasWorkLike: boolean): boolean {
  if (!hasWorkLike) return true
  return entryType === 'work' || entryType === 'internship' || entryType === 'project' || entryType === 'research'
}
