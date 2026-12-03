import { normalizeText } from '../claim-normalize'
import { GOAL_MARKERS, RESULT_MARKERS } from '../policies/goal-result-markers'
import { AMBIGUOUS_NUMBER_WORDS, findNumberWords } from '../policies/number-words'
import { ROLE_INFLATION_VERBS } from '../policies/role-inflation-verbs'
import type { V52GuardrailIntervention, V52ProfileDraft, V52SafeDraft } from '../../schemas/analysis-v5-2.schema'

/**
 * Fact Guard ringan V5.2 (master Bagian 23).
 *
 * ATURAN KERAS, hanya tiga, diperbaiki otomatis. Ketiganya aturan FAKTA (mencegah AI
 * mengarang), bukan aturan keamanan:
 *   1. angka, persentase, atau nominal yang tidak ada di sumber atau jawaban pengguna,
 *   2. placeholder,
 *   3. email atau nomor telepon yang tidak ada di CV.
 *
 * Selebihnya hanya SOROTAN (`review`) dengan saran. Kode tidak pernah mengganti
 * kata kerja, istilah, atau makna kalimat. Pengguna yang memutuskan.
 */

export const V52_VALIDATOR_VERSION = 'v5.2-fact-guard-1'

export interface FactGuardInput {
  entryId: string
  bullets: readonly string[]
  /** Teks entry sumber, dipakai untuk sorotan. */
  entrySourceText: string
  /** Kalimat sumber entry, dipakai jika perbaikan merusak bullet. */
  entrySourceUnits: readonly string[]
  /** Seluruh teks CV + jawaban pengguna: sumber fakta yang diizinkan, termasuk kontak. */
  allowedFactText: string
  /** Padanan istilah yang AI nyatakan sengaja ditambahkan. */
  terminologyEquivalents?: readonly string[]
  sourceSpanIds: readonly string[]
  /** Jika true (untuk guidedBullets pola lengkap), izinkan placeholder [isi datamu], tetap blokir angka/kontak karangan. */
  allowBracketPlaceholders?: boolean
}

export interface FactGuardResult {
  draft: V52SafeDraft | null
  interventions: V52GuardrailIntervention[]
  /** Teks placeholder yang dihapus; bisa dijadikan pertanyaan opsional. */
  removedPlaceholders: string[]
}

// ---------- angka ----------

const DIGIT_TOKEN = /(?:rp\.?\s*)?\d+(?:[.,]\d+)*(?:\s*(?:%|persen|percent))?/gi

function digitValue(token: string): number | null {
  const body = token.replace(/^rp\.?\s*/i, '').replace(/\s*(?:%|persen|percent)$/i, '').trim()
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(body)) return Number(body.replace(/[.,]/g, ''))
  const value = Number(body.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}

/** Semua nilai angka dalam teks: digit dan kata bilangan ("tiga" = 3). */
export function numberValues(text: string): Set<number> {
  const values = new Set<number>()
  for (const match of text.matchAll(DIGIT_TOKEN)) {
    const value = digitValue(match[0])
    if (value !== null) values.add(value)
  }
  for (const match of findNumberWords(text)) values.add(match.value)
  return values
}

function removeNewNumbers(bullet: string, allowed: Set<number>): { text: string; removed: string[] } {
  const removed: string[] = []
  let text = bullet.replace(DIGIT_TOKEN, (token) => {
    const value = digitValue(token)
    if (value === null || allowed.has(value)) return token
    removed.push(token.trim())
    return ''
  })
  for (const match of findNumberWords(text).reverse()) {
    if (AMBIGUOUS_NUMBER_WORDS.has(match.raw.toLowerCase())) continue
    if (allowed.has(match.value)) continue
    removed.push(match.raw)
    text = text.slice(0, match.index) + text.slice(match.index + match.length)
  }
  return { text, removed }
}

// ---------- placeholder dan kontak ----------

const PLACEHOLDER = /\[[^\]]{0,80}\]|\{[^}]{0,80}\}|<[^>]{1,80}>|_{3,}|\bX{2,}\b|\.{3,}|…/g
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const PHONE = /(?:\+?62|0)\d[\d\s-]{7,13}\d/g

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

/** Merapikan sisa kalimat setelah bagian dihapus. */
export function tidyAfterRemoval(text: string): string {
  return text
    .replace(/\(\s*\)/g, '')
    .replace(/\b(?:sebanyak|sejumlah|hingga|sampai|sekitar|lebih\s+dari|kurang\s+dari|up\s+to|over|about)\s+(?=[,.;:]|$)/gi, '')
    .replace(/\s+([,.;:%])/g, '$1')
    .replace(/([,;:])\1+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;:.-]+|[\s,;:-]+$/g, '')
    .trim()
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => /[a-zA-ZÀ-ÿ]/.test(word)).length
}

function tokens(text: string): Set<string> {
  return new Set(normalizeText(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((word) => word.length > 2))
}

/** Kalimat sumber yang paling mirip, dipakai bila perbaikan merusak bullet. */
export function closestSourceUnit(bullet: string, units: readonly string[]): string | null {
  const target = tokens(bullet)
  let best: { unit: string; score: number } | null = null
  for (const unit of units) {
    const candidate = tokens(unit)
    let shared = 0
    for (const word of target) if (candidate.has(word)) shared++
    const score = shared / Math.max(1, Math.min(target.size, candidate.size))
    if (!best || score > best.score) best = { unit, score }
  }
  return best && best.score > 0 ? best.unit.trim() : null
}

// ---------- sorotan ----------

function includesPhrase(normalized: string, phrase: string): boolean {
  const escaped = normalizeText(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(normalized)
}

function roleLevelHighlights(bullet: string, sourceNormalized: string): V52SafeDraft['highlights'] {
  const normalized = normalizeText(bullet)
  return ROLE_INFLATION_VERBS
    .filter((verb) => includesPhrase(normalized, verb) && !includesPhrase(sourceNormalized, verb))
    .slice(0, 1)
    .map((verb) => ({
      text: verb,
      reason: 'role_level' as const,
      note: `Pastikan peranmu memang "${verb}". Jika tidak, pakai kata kerja aslimu.`,
    }))
}

function goalAsResultHighlights(bullet: string, sourceNormalized: string): V52SafeDraft['highlights'] {
  const normalized = normalizeText(bullet)
  const sourceHasGoal = GOAL_MARKERS.some((marker) => includesPhrase(sourceNormalized, marker))
  if (!sourceHasGoal) return []
  const added = RESULT_MARKERS.find((marker) => includesPhrase(normalized, marker) && !includesPhrase(sourceNormalized, marker))
  return added
    ? [{ text: added, reason: 'goal_as_result' as const, note: 'Pastikan hasil setelah kata penghubung ini memang benar terjadi; jika belum ada buktinya, cukup tulis keluaran kerjanya saja tanpa klaim dampak.' }]
    : []
}

/** Istilah dalam kurung atau singkatan kapital yang tidak ada di CV. */
function termHighlights(bullet: string, allowedNormalized: string, equivalents: ReadonlySet<string>): V52SafeDraft['highlights'] {
  const highlights: V52SafeDraft['highlights'] = []
  const seen = new Set<string>()
  const candidates = [
    ...[...bullet.matchAll(/\(([^)]{2,60})\)/g)].map((match) => ({ term: match[1]!.trim(), inParens: true })),
    ...[...bullet.matchAll(/\b[A-Z][A-Z0-9&]{1,7}\b/g)].map((match) => ({ term: match[0], inParens: false })),
  ]
  for (const { term, inParens } of candidates) {
    const key = term.toLowerCase()
    if (seen.has(key) || includesPhrase(allowedNormalized, term)) continue
    seen.add(key)
    const isEquivalent = inParens || equivalents.has(key)
    highlights.push(isEquivalent
      ? { text: term, reason: 'terminology_equivalent', note: `"${term}" ditambahkan sebagai padanan istilah. Hapus jika tidak sesuai.` }
      : { text: term, reason: 'new_entity', note: `"${term}" tidak ada di CV-mu. Hapus jika tidak sesuai.` })
  }
  // "SDLC" di dalam "Software Development Life Cycle/SDLC" cukup disorot sekali (yang lebih lengkap).
  return highlights.filter((item) => !highlights.some((other) =>
    other !== item
    && other.text.length > item.text.length
    && other.text.toLowerCase().includes(item.text.toLowerCase())))
}

// ---------- utama ----------

export function guardDraft(input: FactGuardInput): FactGuardResult {
  const allowedNumbers = numberValues(input.allowedFactText)
  const allowedNormalized = normalizeText(input.allowedFactText)
  const sourceNormalized = normalizeText(input.entrySourceText)
  const contactEmails = new Set((input.allowedFactText.match(EMAIL) ?? []).map((value) => value.toLowerCase()))
  const contactDigits = new Set((input.allowedFactText.match(PHONE) ?? []).map(digitsOnly))
  const equivalents = new Set((input.terminologyEquivalents ?? []).map((value) => value.toLowerCase().trim()))

  const interventions: V52GuardrailIntervention[] = []
  const removedPlaceholders: string[] = []
  const highlights: V52SafeDraft['highlights'] = []
  const bullets: string[] = []

  for (const original of input.bullets) {
    let text = original.trim()
    if (!text) continue

    // 2. placeholder (hanya dihapus pada mode siap salin bersih)
    const placeholders = input.allowBracketPlaceholders ? [] : (text.match(PLACEHOLDER) ?? [])
    if (placeholders.length > 0) {
      removedPlaceholders.push(...placeholders)
      text = text.replace(PLACEHOLDER, '')
    }

    // 3. kontak yang tidak ada di CV
    text = text
      .replace(EMAIL, (email) => (contactEmails.has(email.toLowerCase()) ? email : ''))
      .replace(PHONE, (phone) => (contactDigits.has(digitsOnly(phone)) ? phone : ''))

    // 1. angka baru
    const numbers = removeNewNumbers(text, allowedNumbers)
    text = numbers.text

    const changed = text !== original.trim()
    if (changed) {
      text = tidyAfterRemoval(text)
      const rule = numbers.removed.length > 0 ? 'new_number' : placeholders.length > 0 ? 'placeholder' : 'new_contact'
      if (wordCount(text) < 3) {
        const fallback = closestSourceUnit(original, input.entrySourceUnits)
        if (fallback) {
          interventions.push({ rule, action: 'restored', entryId: input.entryId, before: original, after: fallback })
          bullets.push(fallback)
        } else {
          interventions.push({ rule, action: 'removed', entryId: input.entryId, before: original, after: '' })
        }
        continue
      }
      interventions.push({ rule, action: 'repaired', entryId: input.entryId, before: original, after: text })
    }

    for (const highlight of [
      ...roleLevelHighlights(text, sourceNormalized),
      ...goalAsResultHighlights(text, sourceNormalized),
      ...termHighlights(text, allowedNormalized, equivalents),
    ]) {
      const key = highlight.text.toLowerCase()
      if (highlights.some((existing) => existing.text.toLowerCase() === key || existing.text.toLowerCase().includes(key))) continue
      highlights.push(highlight)
      interventions.push({ rule: highlight.reason, action: 'flagged', entryId: input.entryId, before: text, after: text })
    }
    bullets.push(text)
  }

  const finalBullets = [...new Set(bullets)].slice(0, 6)

  return {
    // Tanpa bullet yang layak, draf tidak ditampilkan (bukan diganti teks pengisi).
    draft: finalBullets.length === 0 ? null : {
      draftId: `draft:${input.entryId}`,
      entryId: input.entryId,
      bullets: finalBullets,
      improvementNote: null,
      status: highlights.length > 0 ? 'review' : 'ready',
      highlights,
      sourceSpanIds: [...input.sourceSpanIds],
    },
    interventions,
    removedPlaceholders,
  }
}

/**
 * Validasi blok prosa bebas (misalnya `profileDraft` atau `recruiterVerdict`)
 * dengan aturan fakta yang sama ketatnya: blokir angka baru, placeholder, dan kontak asing.
 */
export function guardProseBlock(input: {
  entryId: string
  text: string
  beforeText?: string
  allowedFactText: string
}): {
  text: string | null
  status: V52ProfileDraft['status']
  highlights: V52ProfileDraft['highlights']
  interventions: V52GuardrailIntervention[]
} {
  const original = input.text.trim()
  if (!original) {
    return { text: null, status: 'ready', highlights: [], interventions: [] }
  }

  const allowedNumbers = numberValues(input.allowedFactText)
  const allowedNormalized = normalizeText(input.allowedFactText)
  const sourceNormalized = normalizeText(input.beforeText ?? input.allowedFactText)
  const contactEmails = new Set((input.allowedFactText.match(EMAIL) ?? []).map((value) => value.toLowerCase()))
  const contactDigits = new Set((input.allowedFactText.match(PHONE) ?? []).map(digitsOnly))
  const interventions: V52GuardrailIntervention[] = []

  let text = original
  const placeholders = text.match(PLACEHOLDER) ?? []
  if (placeholders.length > 0) {
    text = text.replace(PLACEHOLDER, '')
  }
  text = text
    .replace(EMAIL, (email) => (contactEmails.has(email.toLowerCase()) ? email : ''))
    .replace(PHONE, (phone) => (contactDigits.has(digitsOnly(phone)) ? phone : ''))
  const numbers = removeNewNumbers(text, allowedNumbers)
  text = numbers.text

  if (text !== original) {
    text = tidyAfterRemoval(text)
    const rule = numbers.removed.length > 0 ? 'new_number' : placeholders.length > 0 ? 'placeholder' : 'new_contact'
    if (wordCount(text) < 5) {
      interventions.push({ rule, action: 'removed', entryId: input.entryId, before: original, after: '' })
      return { text: null, status: 'review', highlights: [], interventions }
    }
    interventions.push({ rule, action: 'repaired', entryId: input.entryId, before: original, after: text })
  }

  const highlights: V52ProfileDraft['highlights'] = []
  for (const highlight of [
    ...roleLevelHighlights(text, sourceNormalized),
    ...goalAsResultHighlights(text, sourceNormalized),
    ...termHighlights(text, allowedNormalized, new Set()),
  ]) {
    const key = highlight.text.toLowerCase()
    if (highlights.some((existing) => existing.text.toLowerCase() === key || existing.text.toLowerCase().includes(key))) continue
    highlights.push(highlight)
    interventions.push({ rule: highlight.reason, action: 'flagged', entryId: input.entryId, before: text, after: text })
  }

  return {
    text,
    status: highlights.length > 0 ? 'review' : 'ready',
    highlights,
    interventions,
  }
}
