/**
 * SUGGESTION ENGINE FASE 2A — Slot schema, kunci cache, PII screen,
 * dan sanitasi slot (anti-halusinasi).
 *
 * AI HANYA mengisi slot sempit: tanpa newline, batas panjang ketat,
 * tipe metrik terenum. Validasi isi slot memakai validateHardFacts —
 * slot yang memuat fakta yang TIDAK ada di CV DIGANTI SELURUHNYA dengan
 * placeholder netral (saran tidak dibuang). Setiap penggantian dicatat
 * sebagai metrik evaluasi prompt.
 */
import { z } from 'zod'
import { createHash } from 'node:crypto'

import { validateHardFacts } from './claim-validator'
import {
  SLOT_NEUTRAL_PLACEHOLDERS,
  SUGGESTION_PATTERN_IDS,
  collapseWhitespace,
} from './suggestion-patterns'

/**
 * Kontrak jawaban AI — schema SENGAJA LONGGAR (panjang besar, newline
 * diizinkan): pelanggaran batas ditangani PER-SLOT di sanitizeSlots
 * (collapse + truncate), bukan menolak seluruh jawaban. Bukti produksi:
 * 8 objek >80 karakter membuat jawaban utuh ditolak dan seluruh slot
 * jatuh ke placeholder padahal sisanya valid.
 */
export const SuggestionSlotResponseSchema = z.object({
  slots: z
    .array(
      z.object({
        slotId: z.number().int().min(0),
        metricType: z.enum(['jumlah', 'persen', 'waktu']),
        objek: z.string().max(400),
        aksi: z.string().max(400).nullable(),
        hasil: z.string().max(400).nullable(),
      }),
    )
    .max(80),
})

export type SuggestionSlotResponse = z.infer<typeof SuggestionSlotResponseSchema>

/** Skema JSON yang dikirim ke adapter (draft-7). */
export const SuggestionSlotJsonSchema = z.toJSONSchema(SuggestionSlotResponseSchema, {
  target: 'draft-7',
}) as Record<string, unknown>

export interface SlotCacheKeyInput {
  roleFamily: string | null
  label: string
  actionQuote: string | null
  resultQuote: string | null
  promptVersion: string
  modelVersion: string
  language: 'id' | 'en'
}

/**
 * Kunci cache AMAN-PDP: SHA256(role_family + label + bullet_hash +
 * prompt_version + model_version + language). Isi CV tidak pernah
 * disimpan — hanya hashnya.
 */
export function buildSlotCacheKey(input: SlotCacheKeyInput): string {
  const bulletHash = createHash('sha256')
    .update(
      `${collapseWhitespace(input.actionQuote ?? '')}\u0000${collapseWhitespace(input.resultQuote ?? '')}`,
    )
    .digest('hex')
  const parts = [
    input.roleFamily ?? 'unmapped',
    collapseWhitespace(input.label),
    bulletHash,
    input.promptVersion,
    input.modelVersion,
    input.language,
  ]
  return createHash('sha256').update(parts.join('\u0000'), 'utf8').digest('hex')
}

export interface PiiScreen {
  candidateName: string | null
  organizations: string[]
}

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
const PHONE_PATTERN = /(?<!\d)(?:\+?62|0)8\d{7,11}(?!\d)/

function normalizeForContains(text: string): string {
  return collapseWhitespace(text).toLowerCase()
}

/**
 * Layar PII untuk ISI slot sebelum masuk cache (UU PDP): email, nomor
 * telepon, nama kandidat, atau nama organisasi → JANGAN cache (saran
 * tetap dipakai untuk laporan, hanya penyimpanannya yang dilewati).
 */
export function slotContainsPii(
  values: Array<string | null | undefined>,
  screen: PiiScreen,
): boolean {
  for (const value of values) {
    if (!value) continue
    if (EMAIL_PATTERN.test(value) || PHONE_PATTERN.test(value)) return true
    const normalized = normalizeForContains(value)
    if (normalized.length === 0) continue
    if (
      screen.candidateName &&
      normalized.includes(normalizeForContains(screen.candidateName))
    ) {
      return true
    }
    for (const organization of screen.organizations) {
      const normalizedOrg = normalizeForContains(organization)
      if (normalizedOrg.length >= 4 && normalized.includes(normalizedOrg)) return true
    }
  }
  return false
}

export interface SanitizedSlots {
  metricType: 'jumlah' | 'persen' | 'waktu'
  objek: string
  aksi: string | null
  hasil: string | null
}

export interface SlotReplacement {
  slotId: number
  field: 'objek' | 'aksi' | 'hasil'
  fabricatedValue: string
  placeholder: string
}

export interface SanitizeSlotsOutcome {
  slots: SanitizedSlots
  replacements: SlotReplacement[]
}

/** Batas panjang akhir per field slot — ditegakkan sanitasi (bukan zod). */
const SLOT_MAX_LENGTH = { objek: 80, aksi: 120, hasil: 120 } as const

function truncateOnWord(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace >= Math.floor(max * 0.6) ? cut.slice(0, lastSpace) : cut).trim()
}

/**
 * Sanitasi slot dengan validateHardFacts: fakta di dalam slot yang TIDAK
 * ada di teks CV (angka/uang/persen/tanggal/durasi/tool/sertifikasi/
 * jabatan karangan) → SELURUH slot diganti placeholder netral — saran
 * tetap dipakai, hanya slotnya yang dinetralkan. Newline diruntuhkan dan
 * panjang dipotong pada batas kata (degradasi PER-SLOT — bukan menolak
 * seluruh jawaban). Setiap penggantian dikembalikan untuk metrik
 * evaluasi prompt.
 */
export function sanitizeSlots(input: {
  slotId: number
  parsedCvText: string
  slots: { metricType: 'jumlah' | 'persen' | 'waktu'; objek: string; aksi: string | null; hasil: string | null }
}): SanitizeSlotsOutcome {
  const check = (value: string | null): boolean => {
    if (!value || value.trim().length === 0) return true
    const report = validateHardFacts({ rewrite: value, source: input.parsedCvText })
    return report.findings.every(finding => finding.status !== 'butuh_bukti')
  }

  const replacements: SlotReplacement[] = []
  const sanitizeField = (
    field: 'objek' | 'aksi' | 'hasil',
    value: string | null,
  ): string | null => {
    if (value === null) return null
    const cleaned = truncateOnWord(collapseWhitespace(value), SLOT_MAX_LENGTH[field])
    if (check(cleaned)) return cleaned
    const placeholder: string = SLOT_NEUTRAL_PLACEHOLDERS[field]
    replacements.push({
      slotId: input.slotId,
      field,
      fabricatedValue: value,
      placeholder,
    })
    return placeholder
  }

  const objek =
    sanitizeField('objek', collapseWhitespace(input.slots.objek)) ??
    SLOT_NEUTRAL_PLACEHOLDERS.objek
  const aksi = sanitizeField('aksi', input.slots.aksi)
  const hasil = sanitizeField('hasil', input.slots.hasil)

  return {
    slots: { metricType: input.slots.metricType, objek, aksi, hasil },
    replacements,
  }
}

/** Validasi patternId dari luar (cache/AI) — tidak dikenal = tolak. */
export function isKnownPatternId(value: string): value is (typeof SUGGESTION_PATTERN_IDS)[number] {
  return (SUGGESTION_PATTERN_IDS as readonly string[]).includes(value)
}
