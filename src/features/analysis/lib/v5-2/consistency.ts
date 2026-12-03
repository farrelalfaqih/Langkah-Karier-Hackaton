import { normalizeText } from '../claim-normalize'
import { GRADUATE_STATUS_MARKERS, STUDENT_STATUS_MARKERS } from '../policies/graduate-status-markers'
import { LANGUAGE_LEVEL_MARKERS, LANGUAGE_LINE } from '../policies/language-level-markers'
import { countWords, parseDateRange, splitSentences } from './assessment'

/**
 * Cek deterministik tambahan V5.2 (docs/PERBAIKAN-ANALISIS-CV-V5.2.md bagian A3 dan B).
 * Semuanya universal: berbasis struktur, tanggal, dan kamus bahasa, bukan bidang.
 */

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Frasa utuh (bukan potongan kata), tanpa membedakan huruf besar-kecil. */
export function hasPhrase(text: string, phrase: string): boolean {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`, 'iu').test(text)
}

// ---------- profil ----------

export function profileStats(text: string): { words: number; sentences: number } {
  return { words: countWords(text), sentences: splitSentences(text).length }
}

function trigrams(text: string): string[] {
  const words = normalizeText(text).split(/\s+/).filter((word) => word.length > 1)
  const out: string[] = []
  for (let i = 0; i + 2 < words.length; i++) out.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`)
  return out
}

/** Porsi rangkaian 3 kata di profil yang juga muncul di teks pengalaman (0–1). */
export function profileRepeatRatio(profileText: string, experienceTexts: readonly string[]): number {
  const profile = trigrams(profileText)
  if (profile.length === 0) return 0
  const pool = new Set(experienceTexts.flatMap(trigrams))
  return profile.filter((gram) => pool.has(gram)).length / profile.length
}

// ---------- status lulus vs tanggal ----------

/** Bagian akhir rentang tanggal untuk ditampilkan, misalnya "November 2026". */
function endLabel(dateRange: string): string {
  const parts = dateRange.split(/\s*[–—-]\s*|\s+(?:s\/d|sampai|hingga|to)\s+/i).filter(Boolean)
  return (parts[parts.length - 1] ?? dateRange).trim()
}

/**
 * Konflik: profil/headline menyebut sudah lulus, tetapi pendidikan terakhir baru selesai
 * di masa depan. null bila tidak ada konflik atau tanggal tidak terbaca.
 */
export function detectGraduateConflict(input: {
  statusText: string
  educationDateRanges: ReadonlyArray<string | null>
  now?: Date
}): { endLabel: string } | null {
  const text = input.statusText
  if (!text.trim()) return null
  if (!GRADUATE_STATUS_MARKERS.some((marker) => hasPhrase(text, marker))) return null
  if (STUDENT_STATUS_MARKERS.some((marker) => hasPhrase(text, marker))) return null
  const now = input.now ?? new Date()
  const current = now.getUTCFullYear() * 12 + now.getUTCMonth()
  let latest: { lastMonth: number; label: string } | null = null
  for (const range of input.educationDateRanges) {
    if (!range?.trim()) continue
    const parsed = parseDateRange(range, now)
    if (!parsed) continue
    const lastMonth = parsed[1] - 1
    if (!latest || lastMonth > latest.lastMonth) latest = { lastMonth, label: endLabel(range) }
  }
  return latest && latest.lastMonth > current ? { endLabel: latest.label } : null
}

// ---------- level bahasa ----------

/**
 * true bila ada daftar bahasa tanpa penanda level; false bila level tertulis;
 * null bila CV tidak memuat daftar bahasa sama sekali.
 */
export function missingLanguageLevel(input: { languageSectionTexts: readonly string[]; otherTexts: readonly string[] }): boolean | null {
  const lines = [
    ...input.languageSectionTexts,
    ...input.otherTexts.flatMap((text) => {
      const match = text.match(new RegExp(LANGUAGE_LINE.source, 'gim'))
      return match ?? []
    }),
  ].map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return null
  return !lines.some((line) => LANGUAGE_LEVEL_MARKERS.some((marker) => hasPhrase(line, marker)))
}

// ---------- keahlian yang terbukti tapi belum dicantumkan ----------

export const MAX_UNLISTED_SKILLS = 4

/**
 * Metode dari ARC yang tertulis di teks entry sumber tetapi belum ada di daftar keahlian.
 * Syarat "tertulis di sumber" mencegah istilah karangan AI ikut disarankan.
 */
export function unlistedProvenSkills(input: {
  methodsWithSource: ReadonlyArray<{ methods: readonly string[]; sourceText: string }>
  listedSkills: readonly string[]
}): string[] {
  const listed = input.listedSkills.map(normalizeText).filter(Boolean)
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of input.methodsWithSource) {
    const source = normalizeText(item.sourceText)
    for (const method of item.methods) {
      const key = normalizeText(method)
      if (key.length < 3 || key.split(' ').length > 5 || seen.has(key)) continue
      if (!source.includes(key)) continue
      if (listed.some((skill) => skill.includes(key) || key.includes(skill))) continue
      seen.add(key)
      out.push(method.trim())
      if (out.length >= MAX_UNLISTED_SKILLS) return out
    }
  }
  return out
}
