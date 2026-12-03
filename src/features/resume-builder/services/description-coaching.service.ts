/**
 * COACHING MODE FASE 3 — mesin Q1-Q4 + Suggestion Engine untuk CV Builder.
 *
 * Arsitektur sama dengan Fase 2A di CV Analyzer: AI HANYA MENGUKUR baris
 * deskripsi (Action/Result/muatan/objek konkret via satu panggilan JSON),
 * status kualitas dan pemilihan pattern DIPUTUSKAN KODE
 * (selectSuggestionPattern), slot diisi AI lalu DISANITASI
 * validateHardFacts, dan teks saran akhir DIRANGKAI KODE
 * (composeSuggestion). Analyzer tidak diubah — yang dipakai hanyalah
 * impor dari lib analysis yang murni.
 */
import { z } from 'zod'

import type { AIAdapter } from '@/lib/ai'
import {
  SLOT_NEUTRAL_PLACEHOLDERS,
  composeSuggestion,
  selectSuggestionPattern,
  type SuggestionPatternId,
} from '@/features/analysis/lib/suggestion-patterns'
import {
  SUGGESTION_SLOT_SYSTEM_PROMPT,
  buildSuggestionSlotPrompt,
} from '@/features/analysis/prompts/suggestion-slot.prompt'
import {
  SuggestionSlotJsonSchema,
  SuggestionSlotResponseSchema,
  sanitizeSlots,
  type SanitizedSlots,
} from '@/features/analysis/lib/suggestion-slots'
import {
  DESCRIPTION_COACHING_ASSESSMENT_SYSTEM_PROMPT,
  buildDescriptionCoachingPrompt,
} from '@/features/resume-builder/prompts/description-coaching.prompt'
import {
  ResumeCoachingReviewSchema,
  type ResumeCoachingBullet,
  type ResumeCoachingStatus,
} from '@/features/resume-builder/schemas/resume.schema'

export const COACHING_PROMPT_VERSION = 'coach-q1q4-1'
const MAX_LINES_PER_ENTRY = 10
const MAX_ENTRIES = 30

/** Baris deskripsi = poin CV. Marker bullet yang diketik user (mis. "*") dibuang. */
export function splitDescriptionLines(description: string): string[] {
  return description
    .split('\n')
    .map((line) => line.trim().replace(/^[•●▪◦\-*–—]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, MAX_LINES_PER_ENTRY)
}

/**
 * Toleran terhadap deviasi provider (bukti 2026-11-01: glm mengembalikan
 * wrapper "results" tanpa schemaVersion — json_object SumoPod tidak
 * menegakkan skema JSON yang dikirim). Normalisasi dilakukan
 * normalizeCoachingAssessment; bentuk bullet tetap dipatat keras.
 */
const CoachingAssessmentBulletRawSchema = z.object({
  entryIndex: z.number().int().min(0),
  lineIndex: z.number().int().min(0),
  actionAda: z.boolean(),
  actionQuote: z.string().max(500).nullable(),
  resultAda: z.boolean(),
  resultQuote: z.string().max(500).nullable(),
  muatan: z.string().max(20),
  objekKonkret: z.boolean(),
})

const CoachingAssessmentSchema = z
  .object({
    schemaVersion: z.unknown().optional(),
    bullets: z.array(CoachingAssessmentBulletRawSchema).max(300).optional(),
    results: z.array(CoachingAssessmentBulletRawSchema).max(300).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.bullets && !value.results) {
      ctx.addIssue({
        code: 'custom',
        path: ['bullets'],
        message: 'Tidak ada array bullets (atau results) pada respons.',
      })
    }
  })

type CoachingAssessmentRaw = z.infer<typeof CoachingAssessmentSchema>

/** Wrapper results→bullets, muatan→A/B/C/none, kutipan kosong→null. */
function normalizeCoachingAssessment(raw: CoachingAssessmentRaw): Array<{
  entryIndex: number
  lineIndex: number
  actionAda: boolean
  actionQuote: string | null
  resultAda: boolean
  resultQuote: string | null
  muatan: string
  objekKonkret: boolean
}> {
  const bullets = raw.bullets ?? raw.results ?? []
  const quoteOrNull = (quote: string | null): string | null => {
    const cleaned = quote?.trim() ?? ''
    return cleaned.length > 0 ? cleaned : null
  }
  return bullets.map((bullet) => {
    const muatan = bullet.muatan.toUpperCase().replace(/[^ABC]/g, '')
    return {
      entryIndex: bullet.entryIndex,
      lineIndex: bullet.lineIndex,
      actionAda: bullet.actionAda,
      actionQuote: quoteOrNull(bullet.actionQuote),
      resultAda: bullet.resultAda,
      resultQuote: quoteOrNull(bullet.resultQuote),
      muatan: muatan.length > 0 ? muatan : 'none',
      objekKonkret: bullet.objekKonkret,
    }
  })
}

export const CoachingAssessmentJsonSchema = z.toJSONSchema(CoachingAssessmentSchema, {
  target: 'draft-7',
}) as Record<string, unknown>

export interface CoachingAssessmentInput {
  adapter: AIAdapter
  model?: string
  targetRole: string
  sectionLabel: string
  entries: Array<{ entryIndex: number; label: string; lines: string[] }>
}

export interface CoachingAssessmentLine {
  entryIndex: number
  lineIndex: number
  actionAda: boolean
  actionQuote: string | null
  resultAda: boolean
  resultQuote: string | null
  muatan: string | null
  objekKonkret: boolean
}

function parseJsonResult(raw: string): unknown {
  const normalized = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  return JSON.parse(normalized) as unknown
}

function normalizeForGrounding(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase()
}

/** Anti-fabrikasi kutipan: kutipan yang tidak ada di barisnya → null. */
function groundQuote(line: string, quote: string | null): string | null {
  if (!quote) return null
  const cleaned = quote.trim()
  if (!cleaned) return null
  return normalizeForGrounding(line).includes(normalizeForGrounding(cleaned)) ? cleaned : null
}

/**
 * Satu panggilan AI untuk mengukur semua baris (gaya Q1-Q4 v4:
 * reasoning_effort "medium" — uji provider 2026-10-31, HTTP 200,
 * temperature 0 di level adapter, json_object).
 * Kutipan yang gagal grounding dinetralkan — flag ada/tidak tetap dipakai.
 */
export async function runCoachingAssessment(input: CoachingAssessmentInput): Promise<Map<string, CoachingAssessmentLine>> {
  const usableEntries = input.entries
    .filter((entry) => entry.lines.length > 0)
    .slice(0, MAX_ENTRIES)

  if (usableEntries.length === 0) return new Map()

  const raw = await input.adapter.analyze({
    model: input.model,
    systemPrompt: DESCRIPTION_COACHING_ASSESSMENT_SYSTEM_PROMPT,
    userPrompt: buildDescriptionCoachingPrompt({
      targetRole: input.targetRole,
      sectionLabel: input.sectionLabel,
      entries: usableEntries,
    }),
    jsonSchema: CoachingAssessmentJsonSchema,
    schemaName: 'resume_coaching_assessment_v1',
    maxCompletionTokens: 3600,
    responseMode: 'json_object',
    reasoningEffort: 'medium',
  })

  const zodIssues = (error: z.ZodError): string[] =>
    error.issues
      .slice(0, 10)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)

  let parsed = CoachingAssessmentSchema.safeParse(parseJsonResult(raw))
  if (!parsed.success) {
    // SATU kali perbaikan dengan daftar masalah (pola callWithSingleRepair
    // di analyzer) sebelum menyerah.
    console.warn(
      '[description-coaching] Respons pemeriksaan tidak valid; sekali perbaikan:',
      zodIssues(parsed.error),
    )
    const repairedRaw = await input.adapter.analyze({
      model: input.model,
      systemPrompt: DESCRIPTION_COACHING_ASSESSMENT_SYSTEM_PROMPT,
      userPrompt: `${buildDescriptionCoachingPrompt({
        targetRole: input.targetRole,
        sectionLabel: input.sectionLabel,
        entries: usableEntries,
      })}

PERCOBAAN KEDUA. Respons sebelumnya TIDAK memenuhi FORMAT OUTPUT:

MASALAH:
${zodIssues(parsed.error).map((issue) => `- ${issue}`).join('\n')}

RESPONS SEBELUMNYA:
<PREVIOUS_OUTPUT>
${raw.slice(0, 4000)}
</PREVIOUS_OUTPUT>

Kembalikan HANYA satu objek JSON sesuai FORMAT OUTPUT — wrapper
"bullets" dengan schemaVersion 1 dan nama field yang persis.`,
      jsonSchema: CoachingAssessmentJsonSchema,
      schemaName: 'resume_coaching_assessment_v1_repair',
      maxCompletionTokens: 3600,
      responseMode: 'json_object',
      reasoningEffort: 'medium',
    })
    parsed = CoachingAssessmentSchema.safeParse(parseJsonResult(repairedRaw))
    if (!parsed.success) {
      console.warn(
        '[description-coaching] Respons tetap tidak valid setelah perbaikan:',
        zodIssues(parsed.error),
      )
      throw new Error('Hasil pemeriksaan kualitas AI belum sesuai format.')
    }
  }

  const assessedBullets = normalizeCoachingAssessment(parsed.data)

  const lineTextByKey = new Map<string, string>()
  for (const entry of usableEntries) {
    entry.lines.forEach((line, lineIndex) => {
      lineTextByKey.set(`${entry.entryIndex}:${lineIndex}`, line)
    })
  }

  const result = new Map<string, CoachingAssessmentLine>()
  for (const bullet of assessedBullets) {
    const key = `${bullet.entryIndex}:${bullet.lineIndex}`
    const lineText = lineTextByKey.get(key)
    if (!lineText || result.has(key)) continue

    const actionQuote = groundQuote(lineText, bullet.actionQuote)
    const resultQuote = groundQuote(lineText, bullet.resultQuote)
    result.set(key, {
      entryIndex: bullet.entryIndex,
      lineIndex: bullet.lineIndex,
      actionAda: bullet.actionAda,
      actionQuote,
      resultAda: bullet.resultAda,
      resultQuote,
      muatan: bullet.muatan.trim() || null,
      objekKonkret: bullet.objekKonkret,
    })
  }

  return result
}

/**
 * Status kualitas DIPUTUSKAN KODE dari pattern per baris:
 *   NO_ACTION_NEEDED     → 2 (poin sudah kuat)
 *   CLARIFY_CONTRIBUTION → 0 (kontribusi belum jelas)
 *   lainnya              → 1 (cukup — aksi ada, ukuran/hasil kurang)
 * Semua 2 = Kuat; ada 0 = Perlu Perbaikan; sisanya Cukup.
 */
export function deriveCoachingStatus(patterns: Array<SuggestionPatternId | null>): ResumeCoachingStatus {
  if (patterns.length === 0) return 'Perlu Perbaikan'
  const scores = patterns.map((pattern) => {
    if (pattern === null) return 0
    if (pattern === 'NO_ACTION_NEEDED') return 2
    if (pattern === 'CLARIFY_CONTRIBUTION') return 0
    return 1
  })
  if (scores.every((score) => score === 2)) return 'Kuat'
  if (scores.some((score) => score === 0)) return 'Perlu Perbaikan'
  return 'Cukup'
}

/** Ringkasan kualitas dirangkai KODE — deterministik, tanpa AI. */
export function composeCoachingQualitySummary(
  status: ResumeCoachingStatus,
  kuat: number,
  cukup: number,
  lemah: number,
): string {
  const total = kuat + cukup + lemah
  if (status === 'Kuat') {
    return `Semua ${total} poin sudah memuat aksi yang jelas dan hasil konkret. Pertahankan gaya penulisan ini.`
  }
  const parts: string[] = []
  if (kuat > 0) parts.push(`${kuat} poin sudah kuat`)
  if (cukup > 0) parts.push(`${cukup} poin belum memiliki angka atau hasil konkret`)
  if (lemah > 0) parts.push(`${lemah} poin belum menjelaskan kontribusimu secara spesifik`)
  return `Dari ${total} poin yang diperiksa: ${parts.join(', ')}. Jawab pertanyaan di bawah lalu isi template rumpang dengan data yang benar-benar kamu miliki.`
}

const SLOT_FILL_PATTERNS: ReadonlySet<SuggestionPatternId> = new Set(['ASK_NUMBER', 'FILL_BLANK', 'BEFORE_AFTER'])

function neutralSlots(): SanitizedSlots {
  return { metricType: 'jumlah', objek: SLOT_NEUTRAL_PLACEHOLDERS.objek, aksi: null, hasil: null }
}

/**
 * AI mengisi slot sempit untuk pattern berbasis angka; gagal apa pun
 * didegradasi ke placeholder netral (saran tetap tampil). Slot yang
 * memuat fakta di luar teks sumber diganti placeholder oleh sanitasi.
 */
async function fillSuggestionSlots(
  adapter: AIAdapter,
  items: Array<{ slotId: number; patternId: SuggestionPatternId; actionQuote: string | null; resultQuote: string | null }>,
  sourceText: string,
  model?: string,
): Promise<Map<number, SanitizedSlots>> {
  if (items.length === 0) return new Map()

  try {
    const raw = await adapter.analyze({
      model,
      systemPrompt: SUGGESTION_SLOT_SYSTEM_PROMPT,
      userPrompt: buildSuggestionSlotPrompt({ items }),
      jsonSchema: SuggestionSlotJsonSchema,
      schemaName: 'resume_coaching_slots_v1',
      maxCompletionTokens: 2200,
      responseMode: 'json_object',
      reasoningEffort: 'low',
    })
    const parsed = SuggestionSlotResponseSchema.safeParse(parseJsonResult(raw))
    if (!parsed.success) return new Map()

    const result = new Map<number, SanitizedSlots>()
    for (const slot of parsed.data.slots) {
      if (!items.some((item) => item.slotId === slot.slotId)) continue
      const { slots } = sanitizeSlots({
        slotId: slot.slotId,
        parsedCvText: sourceText,
        slots: {
          metricType: slot.metricType,
          objek: slot.objek,
          aksi: slot.aksi,
          hasil: slot.hasil,
        },
      })
      result.set(slot.slotId, slots)
    }
    return result
  } catch {
    return new Map()
  }
}

export interface DescriptionCoachingInput {
  adapter: AIAdapter
  model?: string
  targetRole: string
  sectionLabel: string
  itemLabel: string
  currentDescription: string
}

/**
 * Alur lengkap "Cek Kualitas" untuk satu deskripsi: ukur (AI) → pilih
 * pattern (KODE) → isi slot (AI + sanitasi) → rangkai saran (KODE).
 */
export async function runDescriptionCoaching(input: DescriptionCoachingInput) {
  const lines = splitDescriptionLines(input.currentDescription)
  if (lines.length === 0) {
    return ResumeCoachingReviewSchema.parse({
      schemaVersion: 1,
      statusKualitas: 'Perlu Perbaikan',
      qualitySummary: 'Deskripsi masih kosong. Tulis satu aktivitas atau hasil per baris terlebih dahulu.',
      strengths: [],
      bullets: [],
    })
  }

  const assessment = await runCoachingAssessment({
    adapter: input.adapter,
    model: input.model,
    targetRole: input.targetRole,
    sectionLabel: input.sectionLabel,
    entries: [{ entryIndex: 0, label: input.itemLabel, lines }],
  })

  const measured = lines.map((_, lineIndex) => assessment.get(`0:${lineIndex}`) ?? null)
  const hasSiblingResult = measured.some((line) => line?.resultAda && line.resultQuote)
  const patterns = measured.map((line) => line
    ? selectSuggestionPattern({
        actionAda: line.actionAda,
        resultAda: line.resultAda,
        muatan: line.muatan,
        actionQuote: line.actionQuote,
        resultQuote: line.resultQuote,
        hasSiblingResult,
      })
    : null)

  const slotItems: Array<{
    slotId: number
    position: number
    patternId: SuggestionPatternId
    actionQuote: string | null
    resultQuote: string | null
  }> = []
  measured.forEach((line, position) => {
    const patternId = patterns[position]
    if (line && patternId !== null && SLOT_FILL_PATTERNS.has(patternId)) {
      slotItems.push({
        slotId: slotItems.length,
        position,
        patternId,
        actionQuote: line.actionQuote,
        resultQuote: line.resultQuote,
      })
    }
  })

  const filled = await fillSuggestionSlots(input.adapter, slotItems, input.currentDescription, input.model)
  const slotsByPosition = new Map<number, SanitizedSlots>()
  for (const item of slotItems) {
    const slots = filled.get(item.slotId)
    if (slots) slotsByPosition.set(item.position, slots)
  }

  const bullets: ResumeCoachingBullet[] = measured.map((line, position) => {
    const text = lines[position]
    if (!line) {
      return {
        lineIndex: position,
        text,
        actionAda: false,
        resultAda: false,
        patternId: null,
        pertanyaan: 'Poin ini belum terbaca. Pastikan setiap baris memuat satu aktivitas atau hasil.',
        template: null,
      }
    }
    const patternId = patterns[position] as SuggestionPatternId
    const composed = composeSuggestion({
      patternId,
      actionQuote: line.actionQuote,
      slots: slotsByPosition.get(position) ?? neutralSlots(),
    })
    return {
      lineIndex: position,
      text,
      actionAda: line.actionAda,
      resultAda: line.resultAda,
      patternId,
      pertanyaan: composed?.pertanyaan ?? null,
      template: composed?.template ?? null,
    }
  })

  const kuat = bullets.filter((bullet) => bullet.patternId === 'NO_ACTION_NEEDED').length
  const lemah = bullets.filter((bullet) => bullet.patternId === null || bullet.patternId === 'CLARIFY_CONTRIBUTION').length
  const cukup = bullets.length - kuat - lemah
  const statusKualitas = deriveCoachingStatus(patterns)
  const strengths = bullets
    .filter((bullet) => bullet.patternId === 'NO_ACTION_NEEDED')
    .slice(0, 5)
    .map((bullet) => `Poin ${bullet.lineIndex + 1} sudah memuat aksi dan hasil konkret: "${bullet.text.slice(0, 120)}"`)

  return ResumeCoachingReviewSchema.parse({
    schemaVersion: 1,
    statusKualitas,
    qualitySummary: composeCoachingQualitySummary(statusKualitas, kuat, cukup, lemah),
    strengths,
    bullets,
  })
}

export interface VerifiedFactMaterial {
  label: string
  facts: string[]
}

/**
 * TUGAS 3 — bahan ringkasan anti-halusinasi: ukur SEMUA deskripsi
 * (pengalaman/proyek/organisasi) dengan kerangka Q1-Q4, lalu kembalikan
 * hanya pasangan aksi→hasil yang kutipannya lolos grounding. Dipakai
 * sebagai "bahan terverifikasi" pada prompt ringkasan.
 */
export async function extractVerifiedFacts(input: {
  adapter: AIAdapter
  model?: string
  targetRole: string
  entries: Array<{ label: string; lines: string[] }>
}): Promise<VerifiedFactMaterial[]> {
  const usableEntries = input.entries
    .map((entry, entryIndex) => ({ ...entry, entryIndex }))
    .filter((entry) => entry.lines.length > 0)
    .slice(0, MAX_ENTRIES)
  if (usableEntries.length === 0) return []

  const assessment = await runCoachingAssessment({
    adapter: input.adapter,
    model: input.model,
    targetRole: input.targetRole,
    sectionLabel: 'pengalaman',
    entries: usableEntries,
  })

  return usableEntries.map((entry) => {
    const facts: string[] = []
    entry.lines.forEach((_, lineIndex) => {
      const measured = assessment.get(`${entry.entryIndex}:${lineIndex}`)
      if (!measured?.actionAda || !measured.actionQuote) return
      const result = measured.resultAda && measured.resultQuote
        ? ` (hasil: ${measured.resultQuote})`
        : ''
      facts.push(`${measured.actionQuote}${result}`)
    })
    return { label: entry.label, facts }
  }).filter((entry) => entry.facts.length > 0)
}
