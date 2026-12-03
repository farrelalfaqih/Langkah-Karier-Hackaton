import { normalizeText } from '../claim-normalize'
import { GOAL_MARKERS } from '../policies/goal-result-markers'
import type { V4ReaderSectionLite } from '../reader-helpers'
import type { V52EntryAssessment, V53TimelineAuditRow } from '../../schemas/analysis-v5-2.schema'
import { parseDateRange, splitSentences } from './assessment'

/**
 * Audit deterministik V5.3.1 (docs/RANCANGAN-HARDENING-AKURASI-DAN-PDF-V5.3.1.md).
 * Seluruh fungsi murni, 100% general lintas bidang (berbasis struktur, bukan kosakata),
 * dan bebas panggilan AI.
 */

const ID_MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const

export function formatAnalysisDateIndonesian(now: Date = new Date()): string {
  const year = now.getUTCFullYear()
  const month = ID_MONTH_NAMES[now.getUTCMonth()] ?? 'Januari'
  const day = String(now.getUTCDate()).padStart(2, '0')
  const iso = `${year}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${day}`
  return `${iso} (${Number(day)} ${month} ${year})`
}

export function detectCvLanguage(text: string): 'id' | 'en' {
  const lower = ` ${text.toLowerCase()} `
  const idHits = (lower.match(/\b(?:dan|yang|untuk|dengan|pada|dari|sebagai|pengalaman|pendidikan|keahlian)\b/g) ?? []).length
  const enHits = (lower.match(/\b(?:and|the|for|with|from|as|experience|education|skills|responsibilities)\b/g) ?? []).length
  return enHits > idHits * 1.2 ? 'en' : 'id'
}

export function findFutureDateRanges(
  sections: readonly V4ReaderSectionLite[],
  now: Date = new Date(),
): string[] {
  const nowExclusiveEnd = now.getUTCFullYear() * 12 + now.getUTCMonth() + 1
  const out: string[] = []
  for (const sec of sections) {
    for (const ent of sec.entries) {
      if (!ent.dateRange?.trim()) continue
      const parsed = parseDateRange(ent.dateRange, now)
      if (parsed && parsed[1] > nowExclusiveEnd) {
        out.push(`${ent.label} (${ent.dateRange})`)
      }
    }
  }
  return [...new Set(out)]
}

export interface HeaderAuditResult {
  cvLanguage: 'id' | 'en'
  unformattedPhones: string[]
  missingFullUrlLabels: string[]
  missingProfessionalLinks: string[]
  mixedDecimals: boolean
  privacySignals: string[]
}

const RAW_PHONE_RE = /(?:\+?62|0)8\d{7,11}\b/g
const FULL_URL_RE = /(?:https?:\/\/|linkedin\.com\/in\/|github\.com\/)/i
const CONTACT_SECTION_TITLE = /\b(?:kontak|contact|header|profil|profile|data\s+diri|personal)\b/i
const STREET_ADDRESS_RE = /\b(?:jl\.?|jalan)\s+[a-z0-9.\s]{3,40}\s+\d{1,4}\b/i
const RT_RW_RE = /\brt\s*0?\d{1,3}\s*[/.-]?\s*rw\s*0?\d{1,3}\b/i
const NIK_RE = /(?<!\d)(?!08|62)\d{16}(?!\d)/
const DOB_RE = /\b(?:ttl|tempat[\s,]+tanggal\s+lahir|tanggal\s+lahir|date\s+of\s+birth|dob)\s*[:=]?\s*(?:\d{1,2}[-/.\s][a-z0-9]+[-/.\s](?:19|20)\d{2})/i

export function auditHeaderAndFormat(
  readerSections: readonly V4ReaderSectionLite[],
  parsedCvText: string,
  rawHeaderLines = '',
): HeaderAuditResult {
  const cvLanguage = detectCvLanguage(parsedCvText)
  const headerSections = readerSections.filter(
    (s, idx) => idx < 2 || CONTACT_SECTION_TITLE.test(s.sourceTitle),
  )
  const headerText = [rawHeaderLines, ...headerSections.map((s) => s.content ?? '')].filter(Boolean).join('\n')
  const sample = `${headerText}\n${parsedCvText.slice(0, 1200)}`

  const unformattedPhones = [...new Set(
    (sample.match(RAW_PHONE_RE) ?? []).filter((raw) => !raw.includes('-') && !raw.includes(' ')),
  )]

  const missingFullUrlLabels: string[] = []
  if (/\blinkedin\b/i.test(sample) && !/linkedin\.com\/in\/\S+/i.test(sample)) {
    missingFullUrlLabels.push('LinkedIn')
  }
  if (/\b(?:portofolio|portfolio)\b/i.test(sample) && !FULL_URL_RE.test(sample.replace(/linkedin\.com\/in\/\S+/gi, ''))) {
    missingFullUrlLabels.push('Portfolio')
  }

  const missingProfessionalLinks: string[] = []
  if (!/linkedin\.com\/in\/\S+/i.test(`${rawHeaderLines}\n${parsedCvText}`)) {
    missingProfessionalLinks.push('LinkedIn')
  }

  // Deteksi ketidakseragaman desimal (koma DAN titik berdampingan pada angka IPK/nilai).
  const commaDecimals = parsedCvText.match(/\b\d,\d{1,2}\b/g) ?? []
  const dotDecimals = parsedCvText.match(/\b\d\.\d{1,2}\b/g) ?? []
  const mixedDecimals = commaDecimals.length > 0 && dotDecimals.length > 0

  const privacySignals: string[] = []
  const privacyScope = `${headerText}\n${parsedCvText.slice(0, 800)}`
  if (RT_RW_RE.test(privacyScope) || STREET_ADDRESS_RE.test(privacyScope)) {
    privacySignals.push('Alamat jalan/RT-RW terlalu rinci di header; cukup cantumkan Kota, Provinsi.')
  }
  if (NIK_RE.test(privacyScope)) {
    privacySignals.push('Nomor identitas 16 digit (NIK) sebaiknya tidak dicantumkan di CV.')
  }
  if (DOB_RE.test(privacyScope)) {
    privacySignals.push('Tanggal lahir lengkap tidak wajib dicantumkan pada CV modern.')
  }

  return {
    cvLanguage,
    unformattedPhones,
    missingFullUrlLabels,
    missingProfessionalLinks,
    mixedDecimals,
    privacySignals,
  }
}

export interface StructureSignalsResult {
  orgInWorkSection: boolean
  inconsistentPronouns: boolean
}

const COMBINED_WORK_ORG_TITLE = /\b(?:pengalaman|experience)\b.*\b(?:organisasi|organization)\b|\b(?:organisasi|organization)\b.*\b(?:pengalaman|experience)\b/i
const WORK_ONLY_TITLE = /\b(?:pengalaman\s+kerja|work\s+experience|riwayat\s+pekerjaan|employment)\b/i

export function auditStructureSignals(
  entriesWithSection: ReadonlyArray<{ entryType: V52EntryAssessment['entryType']; sectionTitle: string; sourceText: string }>,
  cvLanguage: 'id' | 'en',
): StructureSignalsResult {
  const orgInWorkSection = entriesWithSection.some(
    (e) =>
      e.entryType === 'organization' &&
      WORK_ONLY_TITLE.test(e.sectionTitle) &&
      !COMBINED_WORK_ORG_TITLE.test(e.sectionTitle),
  )

  const pronounRe = cvLanguage === 'id' ? /\b(?:saya|aku)\b/i : /\b(?:i|my|me)\b/i
  const bySection = new Map<string, string[]>()
  for (const e of entriesWithSection) {
    const key = e.sectionTitle.trim().toLowerCase()
    const list = bySection.get(key) ?? []
    list.push(e.sourceText)
    bySection.set(key, list)
  }
  let sectionsWithPronoun = 0
  let sectionsWithoutPronoun = 0
  for (const texts of bySection.values()) {
    const joined = texts.join(' ')
    if (pronounRe.test(joined)) sectionsWithPronoun += 1
    else sectionsWithoutPronoun += 1
  }
  const inconsistentPronouns = sectionsWithPronoun > 0 && sectionsWithoutPronoun > 0

  return {
    orgInWorkSection,
    inconsistentPronouns,
  }
}

export interface TimelineEntryInput {
  label: string
  organization: string | null
  dateRange: string | null
  entryType: V52EntryAssessment['entryType'] | 'training'
}

const TRAINING_SECTION_TITLE = /\b(?:pelatihan|training|bootcamp|kursus|course|diklat|workshop|seminar)\b/i

export function hasExplicitMonthOrRange(dateRange: string): boolean {
  const trimmed = dateRange.trim()
  if (/^(?:19|20)\d{2}$/.test(trimmed)) return false
  return /[a-z]{3,}/i.test(trimmed) || /\d{1,2}\s*[/.-]\s*(?:19|20)\d{2}/.test(trimmed) || /[-–—]/.test(trimmed)
}

export function extractTrainingEntries(readerSections: readonly V4ReaderSectionLite[]): TimelineEntryInput[] {
  const out: TimelineEntryInput[] = []
  for (const sec of readerSections) {
    if (!TRAINING_SECTION_TITLE.test(sec.sourceTitle)) continue
    for (const ent of sec.entries) {
      if (!ent.label.trim()) continue
      // Abaikan entri sertifikat tahunan tunggal tanpa bulan/rentang agar tidak memicu overlap palsu.
      if (ent.dateRange && !hasExplicitMonthOrRange(ent.dateRange)) continue
      out.push({
        label: ent.label.trim(),
        organization: ent.organization,
        dateRange: ent.dateRange,
        entryType: 'training',
      })
    }
  }
  return out
}

function mergeIntervals(intervals: ReadonlyArray<[number, number]>): Array<[number, number]> {
  if (intervals.length === 0) return []
  const sorted = [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: Array<[number, number]> = [[sorted[0]![0], sorted[0]![1]]]
  for (const [start, end] of sorted.slice(1)) {
    const last = merged[merged.length - 1]!
    if (start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

export function auditTimeline(
  entries: readonly TimelineEntryInput[],
  educationDateRanges: ReadonlyArray<string | null>,
  now: Date = new Date(),
  trainingEntries: readonly TimelineEntryInput[] = [],
): V53TimelineAuditRow[] {
  const rows: V53TimelineAuditRow[] = []
  const allItems = [...entries, ...trainingEntries]

  const dated: Array<{
    entry: TimelineEntryInput
    start: number
    end: number
    months: number
    display: string
    isPrimaryCommitment: boolean
  }> = []
  const missing: TimelineEntryInput[] = []

  for (const entry of allItems) {
    const display = entry.organization ? `${entry.label} — ${entry.organization}` : entry.label
    if (!entry.dateRange?.trim()) {
      if (entry.entryType === 'work' || entry.entryType === 'internship' || entry.entryType === 'organization') {
        missing.push(entry)
      }
      continue
    }
    const parsed = parseDateRange(entry.dateRange, now)
    if (!parsed) {
      if (entry.entryType === 'work' || entry.entryType === 'internship' || entry.entryType === 'organization') {
        missing.push(entry)
      }
      continue
    }
    const months = Math.max(1, parsed[1] - parsed[0])
    const explicitRange = hasExplicitMonthOrRange(entry.dateRange)
    const isPrimaryCommitment =
      entry.entryType === 'work' ||
      entry.entryType === 'internship' ||
      (entry.entryType === 'training' && explicitRange && months >= 2)
    dated.push({
      entry,
      start: parsed[0],
      end: parsed[1],
      months,
      display,
      isPrimaryCommitment,
    })
  }

  dated.sort((a, b) => a.start - b.start || a.end - b.end)

  for (let i = 0; i < dated.length; i += 1) {
    const cur = dated[i]!
    const primaryOverlaps = cur.isPrimaryCommitment
      ? dated.filter((other, idx) => {
          if (idx === i || !other.isPrimaryCommitment) return false
          return Math.min(cur.end, other.end) - Math.max(cur.start, other.start) >= 1
        })
      : []

    let kind: V53TimelineAuditRow['kind'] = 'normal'
    let hrNote = 'Urutan waktu jelas.'
    if (primaryOverlaps.length > 0) {
      kind = 'overlap'
      hrNote = `Berjalan bersamaan dengan ${primaryOverlaps[0]!.display}. Siapkan penjelasan pembagian waktu dan kedalaman peran.`
    } else if (cur.entry.entryType === 'internship' && cur.months >= 6) {
      kind = 'long_internship'
      hrNote = `Durasi magang ${cur.months} bulan; pastikan jelas apakah bagian dari program kampus/skripsi atau penuh waktu.`
    }
    rows.push({
      period: cur.entry.dateRange!,
      activity: cur.display,
      hrNote,
      kind,
    })
  }

  // Hitung jeda dari gabungan seluruh aktivitas + cakupan pendidikan (merged intervals).
  const eduIntervals = educationDateRanges
    .map((r) => parseDateRange(r, now))
    .filter((v): v is [number, number] => v !== null)
  const coverage = mergeIntervals([
    ...dated.map((d): [number, number] => [d.start, d.end]),
    ...eduIntervals,
  ])

  for (let i = 0; i < coverage.length - 1; i += 1) {
    const cur = coverage[i]!
    const next = coverage[i + 1]!
    const gapMonths = next[0] - cur[1]
    if (gapMonths > 3) {
      rows.push({
        period: `Jeda ~${gapMonths} bulan`,
        activity: 'Antara dua periode aktivitas tercatat',
        hrNote: 'Terdapat rentang >3 bulan tanpa aktivitas maupun pendidikan tercatat. Siapkan penjelasan kegiatan pada periode tersebut.',
        kind: 'gap',
      })
    }
  }

  if (missing.length > 0) {
    rows.push({
      period: 'Tanpa periode',
      activity: missing.map((m) => m.label).join(', '),
      hrNote: 'Periode bulan/tahun belum tertulis pada entri utama ini.',
      kind: 'missing_period',
    })
  }

  return rows.slice(0, 8)
}

export interface ProportionAuditResult {
  primaryLinesApprox: number
  orgLinesApprox: number
  orgDominatesWork: boolean
  proportionNote: string | null
  repeatedWeakWords: Array<{ word: string; count: number }>
}

function extractRoleTokens(targetRole: string): string[] {
  return normalizeText(targetRole)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3)
}

function scoreEntryRoleRelevance(label: string, sourceText: string, roleTokens: readonly string[]): number {
  if (roleTokens.length === 0) return 0
  const haystack = normalizeText(`${label} ${sourceText}`)
  let hits = 0
  for (const token of roleTokens) {
    if (haystack.includes(token)) hits += 1
  }
  return hits
}

const WEAK_CLICHE_WORDS = ['mendukung', 'membantu', 'memperkuat', 'meningkatkan', 'bertanggung jawab'] as const

export function auditProportionAndCliches(
  entries: ReadonlyArray<{ entryType: V52EntryAssessment['entryType']; label?: string; sourceText: string }>,
  uniqueTexts: readonly string[],
  targetRole?: string,
): ProportionAuditResult {
  const approxLines = (text: string) => Math.max(1, Math.ceil(text.trim().length / 85))
  const roleTokens = targetRole?.trim() ? extractRoleTokens(targetRole) : []
  let primaryLinesApprox = 0
  let orgLinesApprox = 0
  let primaryMaxRel = 0
  let orgMaxRel = 0

  for (const entry of entries) {
    const lines = approxLines(entry.sourceText)
    const rel = scoreEntryRoleRelevance(entry.label ?? '', entry.sourceText, roleTokens)
    if (entry.entryType === 'organization' || entry.entryType === 'volunteer') {
      orgLinesApprox += lines
      if (rel > orgMaxRel) orgMaxRel = rel
    } else if (entry.entryType === 'work' || entry.entryType === 'internship') {
      primaryLinesApprox += lines
      if (rel > primaryMaxRel) primaryMaxRel = rel
    }
  }

  // Jika pengalaman organisasi justru paling relevan dengan posisi target dibanding kerja/magang yang ada,
  // jangan kritik panjang organisasi agar tidak kontradiksi dengan saran menonjolkan pengalaman relevan.
  const orgIsMoreRelevant = roleTokens.length > 0 && orgMaxRel > primaryMaxRel
  const orgDominatesWork = !orgIsMoreRelevant && primaryLinesApprox > 0 && orgLinesApprox > primaryLinesApprox
  const proportionNote = orgDominatesWork
    ? `Bagian organisasi (~${orgLinesApprox} baris) lebih panjang dari pengalaman kerja/magang (~${primaryLinesApprox} baris). Pastikan pengalaman kerja tetap paling menonjol.`
    : null

  // Deduplikasi unit teks sebelum menghitung agar tidak terjadi penghitungan ganda.
  const seen = new Set<string>()
  const deduped: string[] = []
  for (const raw of uniqueTexts) {
    const norm = normalizeText(raw)
    if (!norm || seen.has(norm)) continue
    seen.add(norm)
    deduped.push(norm)
  }
  const combined = deduped.join(' ')

  const repeatedWeakWords: Array<{ word: string; count: number }> = []
  for (const word of WEAK_CLICHE_WORDS) {
    const matches = combined.match(new RegExp(`\\b${word}\\b`, 'gi')) ?? []
    if (matches.length >= 3) {
      repeatedWeakWords.push({ word, count: matches.length })
    }
  }
  repeatedWeakWords.sort((a, b) => b.count - a.count)

  return {
    primaryLinesApprox,
    orgLinesApprox,
    orgDominatesWork,
    proportionNote,
    repeatedWeakWords,
  }
}

export function isVerbatimInSource(statement: string, sourceText: string): boolean {
  const clean = (s: string) => normalizeText(s)
    .replace(/^[-*•●▪◦‣⁃\s]+/, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const needle = clean(statement)
  const haystack = clean(sourceText)
  if (!needle || needle.length < 8 || !haystack) return false
  return haystack.includes(needle)
}

/**
 * Memilih secara deterministik & netral bidang: 2–4 pengalaman paling relevan terhadap posisi target
 * (maksimal 1 organisasi kecuali organisasi paling relevan) tanpa memaksa entri 0% relevan saat sudah ada >=2 entri relevan.
 */
export function selectFocusedArcEntries<T extends { entryId: string; entryType: V52EntryAssessment['entryType']; label: string; sourceText: string }>(
  entries: readonly T[],
  targetRole: string,
): T[] {
  const roleTokens = extractRoleTokens(targetRole)
  const scoreRelevance = (entry: T) => scoreEntryRoleRelevance(entry.label, entry.sourceText, roleTokens)

  const typeWeight = (t: V52EntryAssessment['entryType']) =>
    t === 'work' ? 2.5 : t === 'internship' ? 2 : (t === 'project' || t === 'research') ? 1.5 : 1

  const candidates = entries
    .filter((e) => e.entryType !== 'award')
    .map((entry) => ({
      entry,
      relevance: scoreRelevance(entry),
      totalScore: scoreRelevance(entry) * 4 + typeWeight(entry.entryType),
      isOrg: entry.entryType === 'organization' || entry.entryType === 'volunteer',
    }))
    .sort((a, b) => b.totalScore - a.totalScore || b.entry.sourceText.length - a.entry.sourceText.length)

  const relevantCount = candidates.filter((c) => c.relevance > 0).length
  const picked: T[] = []
  let orgPicked = 0
  let nonRelevantPicked = 0
  for (const item of candidates) {
    if (picked.length >= 3) break
    if (relevantCount >= 1 && item.relevance === 0) {
      if (picked.length >= 2 || nonRelevantPicked >= 1) continue
    }
    if (item.isOrg) {
      if (orgPicked >= 1 && item.relevance === 0) continue
      picked.push(item.entry)
      orgPicked += 1
    } else {
      picked.push(item.entry)
    }
    if (item.relevance === 0) nonRelevantPicked += 1
  }

  if (picked.length === 0) {
    return entries.slice(0, 3)
  }
  return picked
}

export function extractClaimStatements(text: string): string[] {
  const lines = text
    .split(/\r?\n|(?:\s*[•●▪◦]\s+)/)
    .flatMap((line) => splitSentences(line))
    .map((s) => s.replace(/^[-*•●▪◦]\s*/, '').trim())
    .filter((s) => s.length >= 10)
  return lines.slice(0, 6)
}

export function detectGoalMarkerPhrases(text: string): string[] {
  const found: string[] = []
  const sentences = extractClaimStatements(text)
  for (const sentence of sentences) {
    for (const marker of GOAL_MARKERS) {
      const re = new RegExp(`\\b${marker}\\s+[^.;,]{8,110}`, 'i')
      const match = sentence.match(re)
      if (match?.[0]) {
        found.push(match[0].trim())
        break
      }
    }
  }
  return [...new Set(found)].slice(0, 6)
}
