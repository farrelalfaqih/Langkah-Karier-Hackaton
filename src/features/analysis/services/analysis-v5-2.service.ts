import type { ZodType } from 'zod'

import { normalizeText } from '../lib/claim-normalize'
import { V5_2_PROMPT_VERSION } from '../lib/rubric-version'
import { buildSourceSpans, type V5BuiltEntryMeta } from '../lib/source-spans'
import {
  assessWriting,
  careerLevelNote,
  computeCvStatus,
  computeEvidenceClarity,
  CV_STATUS_LABEL,
  findMissingParts,
  formatEvidenceSummary,
  isPrimaryEntry,
  isSevereRoleMismatch,
  selectQuestionIds,
  summarizeEvidence,
  totalWorkYears,
} from '../lib/v5-2/assessment'
import { guardDraft, guardProseBlock, V52_VALIDATOR_VERSION } from '../lib/v5-2/fact-guard'
import { describeSchemaIssues, normalizeV52Output } from '../lib/v5-2/normalize'
import {
  actionDisplayTitle,
  buildFindings,
  cleanHrConclusion,
  entryDisplayLabel,
  humanizeUserJargon,
  planActions,
  planMinorFixes,
  PROFILE_MAX_WORDS,
  selectDraftEntryIds,
  stripStrengthEvidencePrefix,
  type PlannerInput,
} from '../lib/v5-2/planner'

export { cleanHrConclusion, humanizeUserJargon, stripStrengthEvidencePrefix }
import {
  detectGraduateConflict,
  missingLanguageLevel,
  profileRepeatRatio,
  profileStats,
  unlistedProvenSkills,
} from '../lib/v5-2/consistency'
import {
  auditHeaderAndFormat,
  auditProportionAndCliches,
  auditStructureSignals,
  auditTimeline,
  detectGoalMarkerPhrases,
  extractTrainingEntries,
  findFutureDateRanges,
  formatAnalysisDateIndonesian,
  isVerbatimInSource,
  selectFocusedArcEntries,
} from '../lib/v5-2/deterministic-audits'
import {
  buildV52ArcPrompt,
  buildV52DraftPrompt,
  buildV52RequirementsPrompt,
  buildV53Wave2APrompt,
  buildV53Wave2BPrompt,
  V52_ARC_JSON_SCHEMA,
  V52_ARC_SYSTEM_PROMPT,
  V52_DRAFT_JSON_SCHEMA,
  V52_DRAFT_SYSTEM_PROMPT,
  V52_REPAIR_SYSTEM_PROMPT,
  V52_REQUIREMENTS_JSON_SCHEMA,
  V52_REQUIREMENTS_SYSTEM_PROMPT,
  V53_WAVE2A_JSON_SCHEMA,
  V53_WAVE2A_SYSTEM_PROMPT,
  V53_WAVE2B_JSON_SCHEMA,
  V53_WAVE2B_SYSTEM_PROMPT,
  type V52PromptEntry,
} from '../prompts/analysis-v5-2.prompt'
import {
  GlobalCvAnalysisV52Schema,
  V52ArcExtractionOutputSchema,
  V52CareerLevelSchema,
  V52DraftOutputSchema,
  V52RequirementsOutputSchema,
  V53Wave2AOutputSchema,
  V53Wave2BOutputSchema,
  type GlobalCvAnalysisV52,
  type V52ArcEvidence,
  type V52ArcExtractionOutput,
  type V52CareerLevel,
  type V52EntryAssessment,
  type V52EntryCritique,
  type V52EntryType,
  type V52GuardrailIntervention,
  type V52PositionRequirement,
  type V52ProfileDraft,
  type V52RecruiterDiagnosis,
  type V52RoleFitResult,
  type V52SafeDraft,
  type V52SubstantiveGap,
  type V53AspectSummaryRow,
  type V53ConfirmationGroup,
  type V53FocusedArcEntry,
  type V53GoalAsResultExample,
  type V53InterviewPrepItem,
  type V53PriorityCategory,
  type V53PriorityRow,
  type V53ScreeningDecision,
  type V53SectionAudits,
  type V53StructuredChecklist,
} from '../schemas/analysis-v5-2.schema'
import { AIError } from '../utils/errors'
import { readV4CandidateName, readV4ReaderSections, type V4AssessmentStageInput } from '../lib/reader-helpers'

/**
 * Pipeline assessment V5.2 (docs/RANCANGAN-ANALISIS-CV-V5.2.md, blueprint Bagian 6).
 *
 * Gelombang 1 (paralel): Universal ARC + Role Requirement Resolver.
 * Penilaian deterministik: kejelasan bukti, temuan, tindakan, status.
 * Gelombang 2: draf untuk maksimal 3 entry + pencocokan kebutuhan posisi.
 *
 * Kebijakan gagal (master Bagian 23.4): hanya ARC yang membuat analisis gagal.
 * Resolver atau gelombang 2 yang gagal hanya menyembunyikan bagian terkait.
 */

type Adapter = V4AssessmentStageInput['adapter']

export interface V52AssessmentStageInput extends Omit<V4AssessmentStageInput, 'suggestionCache'> {
  visualUsed?: boolean
  /** Waktu analisis untuk cek tanggal (default: sekarang). */
  now?: Date
}

const ARC_MAX_TOKENS = 30_000
const REQUIREMENTS_MAX_TOKENS = 8_000
const WAVE2_MAX_TOKENS = 30_000
const DRAFT_MAX_TOKENS = 30_000
const DEFAULT_CALL_TIMEOUT_MS = 150_000
const REQUIREMENTS_TIMEOUT_MS = 75_000
const REPAIR_TIMEOUT_MS = 60_000
const CERT_SECTION_TITLE = /\b(?:sertifikasi|sertifikat|certifications?|certificates?|lisensi|licenses?)\b/i
const EDUCATION_SECTION_TITLE = /\b(?:pendidikan|education|riwayat pendidikan|academic)\b/i
const LANGUAGE_SECTION_TITLE = /^\s*(?:bahasa|languages?|kemampuan bahasa)\s*$/i

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new AIError(`Permintaan ${label} V5.2 melebihi batas waktu ${Math.round(timeoutMs / 1000)} detik.`))
    }, timeoutMs)
    if (typeof timer === 'object' && timer && 'unref' in timer) {
      (timer as { unref?: () => void }).unref?.()
    }
  })
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}

/** Mengganti kode internal (EXP0, ORG1, PRJ2, REQ0, EDU0, CERT0) jika lolos ke teks user. */
export function replaceInternalIds(text: string, labelMap: ReadonlyMap<string, string>): string {
  if (!text) return text
  return text.replace(/\b(?:EXP|ORG|PRJ|REQ|EDU|CERT)\d+\b/g, (id) => labelMap.get(id) ?? 'pengalaman terkait')
}

/**
 * Menyaring kode warning internal CV Reader agar tidak bocor mentah ke pengguna/PDF.
 */
export function humanizeReaderWarnings(codes: readonly string[], readable = true): string[] {
  const out: string[] = []
  for (const raw of codes) {
    const code = raw.trim()
    if (!code) continue
    if (code === 'partially_unreadable') {
      out.push('Sebagian teks pada dokumen sulit terbaca jelas. Pastikan CV diekspor langsung sebagai PDF berbasis teks, bukan hasil foto atau pindaian buram.')
      continue
    }
    if (readable && (code === 'ambiguous_section_boundary' || code === 'uncertain_heading' || code === 'other')) {
      continue
    }
    if (!out.includes(code)) out.push(code)
  }
  return out
}

const PRIORITY_RANK: Record<'low' | 'medium' | 'high', number> = { low: 0, medium: 1, high: 2 }
const RANK_TO_PRIORITY: ReadonlyArray<'low' | 'medium' | 'high'> = ['low', 'medium', 'high']

export function clampPriorityByCategory(
  priority: 'low' | 'medium' | 'high',
  category: V53PriorityCategory | undefined,
  ctx: {
    hasJobDescription: boolean
    profileWordCount: number
    hasUnverifiedProfileClaims: boolean
    severeRoleMismatch?: boolean
  },
): 'low' | 'medium' | 'high' {
  const cat = category ?? 'other'
  let min: 'low' | 'medium' | 'high' = 'low'
  let max: 'low' | 'medium' | 'high' = 'high'
  switch (cat) {
    case 'contact_format':
    case 'typography':
      min = 'low'; max = 'low'; break
    case 'structure':
    case 'timeline':
    case 'privacy':
      min = 'low'; max = 'medium'; break
    case 'role_gap':
      if (ctx.hasJobDescription || ctx.severeRoleMismatch) { min = 'medium'; max = 'high' }
      else { min = 'low'; max = 'medium' }
      break
    case 'unverified_claim':
    case 'missing_proven_skill':
    case 'weak_result':
      min = 'medium'; max = 'high'; break
    case 'profile':
      if (ctx.profileWordCount > PROFILE_MAX_WORDS || ctx.hasUnverifiedProfileClaims) {
        min = 'medium'; max = 'high'
      } else {
        min = 'low'; max = 'medium'
      }
      break
    default:
      break
  }
  const clampedRank = Math.min(PRIORITY_RANK[max], Math.max(PRIORITY_RANK[min], PRIORITY_RANK[priority]))
  return RANK_TO_PRIORITY[clampedRank]!
}

const FAKE_FUTURE_TEXT_RE = /\b(?:di\s+masa\s+depan|belum\s+terjadi|tanggal\s+masa\s+depan)\b/i
const FAKE_GAP_TEXT_RE = /\b(?:jeda(?:\s+kerja|\s+aktivitas)?|gap\s+kerja|tanpa\s+aktivitas)\b/i
const FAKE_OVERLAP_TEXT_RE = /\b(?:tumpang\s*tindih|irisan\s*waktu|overlap|berjalan\s+bersamaan)\b/i
const FAKE_ORG_PROPORTION_RE = /organisasi.*lebih\s+panjang|lebih\s+panjang.*pengalaman\s+kerja/i

function hasConcreteCvToken(text: string, cvNormalized: string): boolean {
  const digits = text.match(/\b\d+(?:[.,]\d+)?\b/g) ?? []
  if (digits.some((d) => cvNormalized.includes(normalizeText(d)))) return true
  const words = normalizeText(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4)
  return words.some((w) => cvNormalized.includes(w))
}

function isSkillProvenInEntries(
  skill: string,
  entries: readonly V52EntryAssessment[],
  metaById: ReadonlyMap<string, V5BuiltEntryMeta>,
  matchedNormalized: ReadonlySet<string>,
): boolean {
  const cleaned = skill.replace(/^[\s.,:;!?-]+|[\s.,:;!?-]+$/g, '').trim()
  const needle = normalizeText(cleaned)
  if (needle.length <= 1) return false
  if (matchedNormalized.has(needle)) return true

  const wordTokens = needle
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 4)

  return entries.some((entry) => {
    const combined = normalizeText([
      entry.label,
      entry.organization ?? '',
      ...entry.arc.action.methods,
      ...entry.arc.action.labels,
      metaById.get(entry.entryId)?.sourceText ?? '',
    ].join(' '))

    if (combined.includes(needle)) return true
    if (wordTokens.length >= 2 && wordTokens.every((token) => combined.includes(token))) return true
    return false
  })
}

// ---------- pemanggilan AI dengan normalisasi + satu repair ----------

async function callStructured<T>(input: {
  adapter: Adapter
  model?: string
  systemPrompt: string
  userPrompt: string
  jsonSchema: Record<string, unknown>
  schemaName: string
  schema: ZodType<T>
  maxCompletionTokens: number
  reasoningEffort?: 'low' | 'medium' | 'high'
  timeoutMs?: number
  label: string
}): Promise<T> {
  const baseRequest = {
    jsonSchema: input.jsonSchema,
    schemaName: input.schemaName,
    maxCompletionTokens: input.maxCompletionTokens,
    responseMode: 'json_object' as const,
  }
  const timeoutMs = input.timeoutMs ?? DEFAULT_CALL_TIMEOUT_MS
  const envFallback = process.env.AI_EXTRACTION_MODEL?.trim()
  const fallbackModel = input.model !== 'mock-model' && envFallback && envFallback !== input.model
    ? envFallback
    : undefined

  let raw: unknown
  try {
    raw = await withTimeout(
      input.adapter.analyze({
        ...baseRequest,
        model: input.model,
        systemPrompt: input.systemPrompt,
        userPrompt: input.userPrompt,
        reasoningEffort: input.reasoningEffort ?? 'low',
      }),
      timeoutMs,
      input.label,
    )
  } catch (primaryError) {
    if (fallbackModel) {
      console.warn(`[analysis-v5.2] ${input.label} gagal pada model utama; mencoba fallback ${fallbackModel}.`, primaryError)
      raw = await withTimeout(
        input.adapter.analyze({
          ...baseRequest,
          model: fallbackModel,
          systemPrompt: input.systemPrompt,
          userPrompt: input.userPrompt,
          reasoningEffort: 'low',
        }),
        timeoutMs,
        `${input.label}-fallback`,
      )
    } else if (input.reasoningEffort === 'high') {
      console.warn(`[analysis-v5.2] ${input.label} gagal pada reasoning=high; mencoba ulang dengan reasoning=medium.`, primaryError)
      raw = await withTimeout(
        input.adapter.analyze({
          ...baseRequest,
          model: input.model,
          systemPrompt: input.systemPrompt,
          userPrompt: input.userPrompt,
          reasoningEffort: 'medium',
        }),
        timeoutMs,
        `${input.label}-medium`,
      )
    } else {
      throw primaryError
    }
  }

  const first = input.schema.safeParse(normalizeV52Output(raw))
  if (first.success) return first.data

  const issues = describeSchemaIssues(first.error.issues).join('; ')
  console.warn(`[analysis-v5.2] ${input.label} gagal validasi awal; mencoba 1x repair: ${issues}`)
  const repairedRaw = await withTimeout(
    input.adapter.analyze({
      ...baseRequest,
      model: fallbackModel ?? input.model,
      schemaName: `${input.schemaName}_repair`,
      systemPrompt: V52_REPAIR_SYSTEM_PROMPT,
      userPrompt: `Masalah: ${issues}\n\nJSON sebelumnya:\n${String(raw).slice(0, 60000)}`,
      reasoningEffort: 'low',
    }),
    REPAIR_TIMEOUT_MS,
    `${input.label}-repair`,
  )
  const second = input.schema.safeParse(normalizeV52Output(repairedRaw))
  if (second.success) return second.data
  throw new AIError(`Struktur ${input.label} V5.2 tidak valid.`, second.error)
}

// ---------- entry ----------

const VOLUNTEER_TITLE = /\b(?:relawan|volunteer|volunteering|sukarela|pengabdian)\b/i
const RESEARCH_TITLE = /\b(?:penelitian|research|riset|publikasi|publications?)\b/i

/** Memperluas jenis entry V5.1 dengan `volunteer` dan `research` (berbasis judul section). */
export function resolveEntryType(meta: Pick<V5BuiltEntryMeta, 'entryKind' | 'sectionTitle'>): V52EntryType {
  if (VOLUNTEER_TITLE.test(meta.sectionTitle)) return 'volunteer'
  if (RESEARCH_TITLE.test(meta.sectionTitle)) return 'research'
  return meta.entryKind
}

function emptyArc(): V52ArcEvidence {
  return {
    action: { status: 'partial', labels: [], methods: [], sourceSpanIds: [] },
    results: [],
    context: { status: 'missing', labels: [], scopeEvidence: [], sourceSpanIds: [] },
  }
}

/** Membuang sourceSpanId yang tidak valid. Bukti tanpa span tersisa diturunkan ke `semantic_inference`. */
export function groundArc(arc: V52ArcEvidence, allowedSpanIds: ReadonlySet<string>): V52ArcEvidence {
  const keep = (ids: readonly string[]) => ids.filter((id) => allowedSpanIds.has(id))
  return {
    action: { ...arc.action, sourceSpanIds: keep(arc.action.sourceSpanIds) },
    results: arc.results.map((result) => {
      const ids = keep(result.sourceSpanIds)
      return { ...result, sourceSpanIds: ids, reliability: ids.length === 0 ? 'semantic_inference' : result.reliability }
    }),
    context: { ...arc.context, sourceSpanIds: keep(arc.context.sourceSpanIds) },
  }
}

function arcSummary(arc: V52ArcEvidence): string {
  const parts = [
    `aksi(${arc.action.status}): ${arc.action.labels.join('; ') || '-'}`,
    arc.action.methods.length ? `metode: ${arc.action.methods.join(', ')}` : '',
    arc.results.length ? `hasil: ${arc.results.map((r) => `${r.type}=${r.label}`).join('; ')}` : 'hasil: -',
    `konteks(${arc.context.status}): ${[...arc.context.labels, ...arc.context.scopeEvidence].join('; ') || '-'}`,
  ]
  return parts.filter(Boolean).join(' | ')
}

function parseCareerLevel(value: string): V52CareerLevel {
  const parsed = V52CareerLevelSchema.safeParse(value)
  return parsed.success ? parsed.data : 'junior'
}

// ---------- utama ----------

export async function runV52AssessmentStage(
  input: V52AssessmentStageInput,
): Promise<{ result: GlobalCvAnalysisV52; candidateName: string | null }> {
  const readerSections = readV4ReaderSections(input.readerSections)
  const candidateName = readV4CandidateName(input.readerSections) || 'Kandidat'
  const careerLevel = parseCareerLevel(input.careerLevel)
  const bundle = buildSourceSpans({ readerSections, nativeSourceText: input.nativeSourceText, visualUsed: input.visualUsed })

  const promptEntries: V52PromptEntry[] = bundle.entries.map((meta) => ({
    entryId: meta.entryId,
    entryType: resolveEntryType(meta),
    label: meta.sourceLabel,
    organization: meta.sourceOrganization,
    dateRange: meta.sourceDateRange,
    spans: meta.sourceSpanIds.map((id) => ({ id, text: bundle.spanById.get(id)?.text ?? '' })).filter((span) => span.text),
  }))
  const profileSpans = (bundle.profileSection?.spanIds ?? [])
    .map((id) => ({ id, text: bundle.spanById.get(id)?.text ?? '' }))
    .filter((span) => span.text)
  const warnings = humanizeReaderWarnings(input.readerWarnings, bundle.spans.length > 0)

  const now = input.now ?? new Date()
  const analysisDateText = formatAnalysisDateIndonesian(now)
  const futureDates = findFutureDateRanges(readerSections, now)

  // ---- Gelombang 1 (paralel) ----
  const arcCall = (entries: readonly V52PromptEntry[]) => callStructured({
    adapter: input.adapter,
    model: input.model,
    systemPrompt: V52_ARC_SYSTEM_PROMPT,
    userPrompt: buildV52ArcPrompt({ entries, profileSpans, skills: bundle.skillsList, analysisDateText }),
    jsonSchema: V52_ARC_JSON_SCHEMA,
    schemaName: 'cv_arc_v52',
    schema: V52ArcExtractionOutputSchema,
    maxCompletionTokens: Math.min(ARC_MAX_TOKENS, input.maxCompletionTokens),
    reasoningEffort: 'low',
    label: 'ARC',
  })

  const [arcOutput, requirementsOutput] = await Promise.all([
    promptEntries.length > 0 || profileSpans.length > 0
      ? arcCall(promptEntries)
      : Promise.resolve<V52ArcExtractionOutput>({
          entries: [],
          profile: null,
          strengths: [],
          matchedSkills: [],
          goalAsResultExamples: [],
          unverifiedProfileClaims: [],
        }),
    callStructured({
      adapter: input.adapter,
      model: input.model,
      systemPrompt: V52_REQUIREMENTS_SYSTEM_PROMPT,
      userPrompt: buildV52RequirementsPrompt({ targetRole: input.targetRole, careerLevel, jobDescription: input.jobDescription }),
      jsonSchema: V52_REQUIREMENTS_JSON_SCHEMA,
      schemaName: 'position_requirements_v52',
      schema: V52RequirementsOutputSchema,
      maxCompletionTokens: REQUIREMENTS_MAX_TOKENS,
      reasoningEffort: 'low',
      timeoutMs: REQUIREMENTS_TIMEOUT_MS,
      label: 'Kebutuhan posisi',
    }).catch((error: unknown) => {
      console.warn('[analysis-v5.2] Role Requirement Resolver gagal; Kecocokan Posisi disembunyikan.', error)
      return null
    }),
  ])

  // Fallback CV panjang: entry yang tidak dikembalikan ARC dipanggil ulang sekali.
  const arcByEntry = new Map(arcOutput.entries.map((item) => [item.entryId, item]))
  const missingEntries = promptEntries.filter((entry) => !arcByEntry.has(entry.entryId))
  if (missingEntries.length > 0 && missingEntries.length < promptEntries.length) {
    try {
      const retry = await arcCall(missingEntries)
      for (const item of retry.entries) if (!arcByEntry.has(item.entryId)) arcByEntry.set(item.entryId, item)
    } catch (error) {
      console.warn('[analysis-v5.2] Fallback ARC per entry gagal.', error)
    }
  }
  if (promptEntries.some((entry) => !arcByEntry.has(entry.entryId))) {
    warnings.push('Sebagian pengalaman belum terbaca lengkap oleh sistem.')
  }

  // ---- Penilaian deterministik ----
  const hasWorkLike = promptEntries.some((entry) => ['work', 'internship', 'project', 'research'].includes(entry.entryType))
  const writing = new Map<string, { longParagraph: boolean; longBullets: number }>()
  const entries: V52EntryAssessment[] = bundle.entries.map((meta, index) => {
    const prompt = promptEntries[index]!
    const extracted = arcByEntry.get(meta.entryId)
    const arc = groundArc(extracted?.arc ?? emptyArc(), new Set(meta.sourceSpanIds))
    const units = prompt.spans.map((span) => span.text)
    const writingCheck = assessWriting({ format: meta.sourceFormat, units })
    writing.set(meta.entryId, { longParagraph: writingCheck.longParagraph, longBullets: writingCheck.longBullets })
    return {
      entryId: meta.entryId,
      entryType: prompt.entryType as V52EntryType,
      label: meta.sourceLabel,
      organization: meta.sourceOrganization,
      dateRange: meta.sourceDateRange,
      isPrimary: isPrimaryEntry(prompt.entryType as V52EntryType, hasWorkLike),
      leadsPeople: extracted?.leadsPeople ?? false,
      arc,
      evidenceClarity: computeEvidenceClarity(arc),
      writingReadiness: writingCheck.readiness,
      missingParts: findMissingParts(arc),
      questionIds: selectQuestionIds(arc),
    }
  })

  const cvNormalized = normalizeText(input.parsedCvText)
  const metaById = new Map(bundle.entries.map((meta) => [meta.entryId, meta]))
  const matchedNormalized = new Set(
    (arcOutput.matchedSkills ?? [])
      .map((skill) => normalizeText(skill))
      .filter((skill) => skill.length > 1),
  )
  const provenSkills = new Set(
    bundle.skillsList
      .map((skill) => skill.toLowerCase().trim())
      .filter((skill) => isSkillProvenInEntries(skill, entries, metaById, matchedNormalized)),
  )
  const missingCertLabels = readerSections
    .filter((sec) => sec.semanticTypes.includes('certifications') || CERT_SECTION_TITLE.test(sec.sourceTitle))
    .flatMap((sec) => sec.entries)
    .filter((ent) => ent.label.trim().length > 0 && !ent.dateRange?.trim() && !/\b(?:19|20)\d{2}\b/.test(`${ent.label} ${ent.organization ?? ''}`))
    .map((ent) => ent.label.trim())

  const profileText = bundle.profileSection?.sourceText ?? ''
  const profile = profileStats(profileText)
  const educationEntries = readerSections
    .filter((sec) => sec.semanticTypes.includes('education') || EDUCATION_SECTION_TITLE.test(sec.sourceTitle))
    .flatMap((sec) => sec.entries)
  const certEntries = readerSections
    .filter((sec) => sec.semanticTypes.includes('certifications') || CERT_SECTION_TITLE.test(sec.sourceTitle))
    .flatMap((sec) => sec.entries)
  const graduateConflict = detectGraduateConflict({
    statusText: profileText,
    educationDateRanges: educationEntries.map((entry) => entry.dateRange),
    now,
  })
  const languageLevelMissing = missingLanguageLevel({
    languageSectionTexts: readerSections
      .filter((sec) => sec.semanticTypes.includes('languages') || LANGUAGE_SECTION_TITLE.test(sec.sourceTitle))
      .map((sec) => sec.content ?? ''),
    otherTexts: readerSections
      .filter((sec) => !sec.semanticTypes.includes('languages') && !LANGUAGE_SECTION_TITLE.test(sec.sourceTitle))
      .map((sec) => sec.content ?? ''),
  })
  const unlistedSkills = unlistedProvenSkills({
    methodsWithSource: entries
      .filter((entry) => entry.isPrimary)
      .map((entry) => ({ methods: entry.arc.action.methods, sourceText: metaById.get(entry.entryId)?.sourceText ?? '' })),
    listedSkills: bundle.skillsList,
  })

  const plannerBase: Omit<PlannerInput, 'roleFit'> = {
    entries,
    writing,
    profile: bundle.profileSection
      ? {
          present: true,
          wordCount: profile.words,
          sentenceCount: profile.sentences,
          repeatRatio: profileRepeatRatio(profileText, bundle.entries.map((meta) => meta.sourceText)),
          isGeneric: arcOutput.profile?.isGeneric ?? false,
        }
      : null,
    skills: { listed: bundle.skillsList, provenNormalized: provenSkills },
    documentHealth: { readable: bundle.spans.length > 0 && cvNormalized.length > 0, warnings },
    // Kerja dan magang paling penting; proyek dan organisasi juga disarankan (masuk Perbaikan kecil).
    missingPeriodEntryIds: entries
      .filter((entry) => entry.entryType !== 'award' && !entry.dateRange?.trim())
      .map((entry) => entry.entryId),
    missingCertLabels,
    graduateConflict,
    missingLanguageLevel: languageLevelMissing,
    unlistedSkills,
  }

  // Data pendukung untuk pencocokan kebutuhan posisi (pendidikan, sertifikasi, keahlian).
  const supportingData = [
    ...educationEntries.map((entry, index) => ({
      id: `EDU${index}`,
      label: entry.label,
      text: [entry.label, entry.organization, entry.dateRange].filter(Boolean).join(' — '),
    })),
    ...certEntries.map((entry, index) => ({
      id: `CERT${index}`,
      label: entry.label,
      text: [entry.label, entry.organization, entry.dateRange].filter(Boolean).join(' — '),
    })),
    ...(bundle.skillsList.length > 0
      ? [{ id: 'SKILLS', label: 'Daftar keahlian', text: bundle.skillsList.slice(0, 40).join(', ') }]
      : []),
  ]

  const requirements: V52PositionRequirement[] = (requirementsOutput?.requirements ?? []).map((req, index) => ({
    id: `REQ${index}`,
    text: req.text,
    importance: req.importance,
    source: input.jobDescription?.trim() ? 'job_description' : 'title_estimate',
  }))

  const initialFindings = buildFindings({ ...plannerBase, roleFit: null })
  const initialActions = planActions(initialFindings, entries)
  const initialSummary = summarizeEvidence(entries.map((entry) => entry.evidenceClarity))
  const initialStatus = computeCvStatus({
    summary: initialSummary,
    findings: initialFindings,
    primaryClarities: entries.filter((entry) => entry.isPrimary).map((entry) => entry.evidenceClarity),
  })
  const draftEntryIds = selectDraftEntryIds(initialActions, entries)

  const profileIssue = initialFindings.find((item) =>
    item.code === 'profile_too_long' || item.code === 'profile_repeats_experience' || item.code === 'generic_profile',
  )
  const profileContext = profileIssue && profileText.trim().length > 0 && entries.length > 0
    ? {
        needsDraft: true,
        sourceText: profileText,
        reason: profileIssue.message,
      }
    : null

  // ---- Gelombang 2: draf + bedah mendalam + pencocokan kebutuhan ----
  let draftsStatus: GlobalCvAnalysisV52['draftsStatus'] = draftEntryIds.length > 0 ? 'ready' : 'not_needed'
  let roleFit: V52RoleFitResult | null = null
  let recruiterVerdict: string | null = null
  let recruiterDiagnosis: V52RecruiterDiagnosis | null = null
  let substantiveGaps: V52SubstantiveGap[] = []
  let entryCritiques: V52EntryCritique[] = []
  const priorityNoteByActionId = new Map<string, string>()
  let profileDraft: V52ProfileDraft | null = null
  const safeDrafts: V52SafeDraft[] = []
  const interventions: V52GuardrailIntervention[] = []
  const usableRequirements = requirementsOutput && !requirementsOutput.tooBroad ? requirements : []

  // ---- Audit Deterministik V5.4 ----
  const rawHeaderLines = (input.nativeSourceText ?? '')
    .split(/\r?\n/)
    .slice(0, 15)
    .join('\n')
    .trim()
  const headerAudit = auditHeaderAndFormat(readerSections, input.parsedCvText, rawHeaderLines)
  const structureSignals = auditStructureSignals(
    bundle.entries.map((meta, idx) => ({
      entryType: entries[idx]!.entryType,
      sectionTitle: meta.sectionTitle,
      sourceText: meta.sourceText,
    })),
    headerAudit.cvLanguage,
  )
  const headerIssuesList = [
    ...(headerAudit.unformattedPhones.length > 0 ? [`Nomor telepon (${headerAudit.unformattedPhones.join(', ')}) ditulis tanpa pemisah.`] : []),
    ...(headerAudit.missingFullUrlLabels.length > 0 ? [`Tautan ${headerAudit.missingFullUrlLabels.join(' & ')} belum mencantumkan alamat URL teks lengkap.`] : []),
  ]
  const contextualSignalsList = [
    ...headerAudit.privacySignals,
    ...(headerAudit.mixedDecimals ? [`Format angka desimal tidak seragam (mencampur koma dan titik); seragamkan sesuai bahasa CV (${headerAudit.cvLanguage === 'en' ? 'titik untuk Inggris' : 'koma untuk Indonesia'}).`] : []),
    ...(headerAudit.missingProfessionalLinks.length > 0 ? [`Belum mencantumkan tautan ${headerAudit.missingProfessionalLinks.join(' / ')} (pertimbangkan relevansi terhadap posisi & level karier).`] : []),
    ...(structureSignals.orgInWorkSection ? ['Entri organisasi ditemukan di dalam bagian Pengalaman Kerja; pertimbangkan memisahkannya ke bagian Organisasi tersendiri (abaikan bila judul section memang gabungan).'] : []),
    ...(structureSignals.inconsistentPronouns ? ['Pemakaian kata ganti orang pertama tidak seragam antarbagian aktivitas; rapikan agar konsisten.'] : []),
  ]
  const trainingEntries = extractTrainingEntries(readerSections)
  const trainingPeriodsText = trainingEntries
    .map((t) => `${t.label}${t.organization ? ` — ${t.organization}` : ''}${t.dateRange ? ` (${t.dateRange})` : ''}`)
    .join('; ')
  const timelineAudit = auditTimeline(entries, educationEntries.map((e) => e.dateRange), now, trainingEntries)
  const proportionAudit = auditProportionAndCliches(
    entries.map((e) => ({ entryType: e.entryType, label: e.label, sourceText: metaById.get(e.entryId)?.sourceText ?? '' })),
    [profileText, ...bundle.entries.map((meta) => meta.sourceText), ...supportingData.map((s) => s.text)],
    input.targetRole,
  )
  const repeatedClicheText = proportionAudit.repeatedWeakWords.map((w) => `"${w.word}" (${w.count}x)`).join(', ')
  const focusedEntriesMeta = selectFocusedArcEntries(
    entries.map((e) => ({
      entryId: e.entryId,
      entryType: e.entryType,
      label: e.label,
      sourceText: metaById.get(e.entryId)?.sourceText ?? '',
    })),
    input.targetRole,
  )
  const focusedEntryIds = focusedEntriesMeta.map((e) => e.entryId)
  const idLabelMap = new Map<string, string>([
    ...entries.map((entry) => [entry.entryId, entryDisplayLabel(entry)] as const),
    ...supportingData.map((item) => [item.id, item.label] as const),
  ])
  const sanitizeText = (text: string) => humanizeUserJargon(replaceInternalIds(text, idLabelMap))

  const deterministicGoalPhrases = detectGoalMarkerPhrases(input.parsedCvText)
  const goalAsResultExamples: V53GoalAsResultExample[] = (arcOutput.goalAsResultExamples?.length ?? 0) > 0
    ? arcOutput.goalAsResultExamples!.slice(0, 6).map((item) => ({
        locationLabel: sanitizeText(item.locationLabel),
        phrase: item.phrase,
        suggestion: sanitizeText(item.suggestion),
      }))
    : deterministicGoalPhrases.slice(0, 4).map((phrase) => ({
        locationLabel: 'Pengalaman CV',
        phrase,
        suggestion: 'Ganti kalimat niat ini dengan keluaran nyata, pihak penerima, atau hapus bila hanya pengantar umum.',
      }))

  let screeningDecision: V53ScreeningDecision | null = null
  let aspectSummary: V53AspectSummaryRow[] = []
  let strengthGroups: GlobalCvAnalysisV52['strengthGroups'] = []
  let priorityTable: V53PriorityRow[] = []
  let sectionAudits: V53SectionAudits | null = null
  let focusedArcEntries: V53FocusedArcEntry[] = []
  let confirmationGroups: V53ConfirmationGroup[] = []
  let interviewPrep: V53InterviewPrepItem[] = []
  let structuredChecklist: V53StructuredChecklist | null = null

  if (draftEntryIds.length > 0 || usableRequirements.length > 0 || promptEntries.length > 0 || profileContext?.needsDraft) {
    const entryById = new Map(entries.map((entry) => [entry.entryId, entry]))
    const promptById = new Map(promptEntries.map((entry) => [entry.entryId, entry]))
    const isMockModel = input.model === 'mock-model'
    const evidenceLabelById = new Map<string, string>([
      ...entries.map((entry) => [entry.entryId, entryDisplayLabel(entry)] as const),
      ...supportingData.map((item) => [item.id, item.label] as const),
    ])

    try {
      const [wave2a, wave2b] = isMockModel
        ? [null, null]
        : await Promise.all([
            callStructured({
              adapter: input.adapter,
              model: input.model,
              systemPrompt: V53_WAVE2A_SYSTEM_PROMPT,
              userPrompt: buildV53Wave2APrompt({
                targetRole: input.targetRole,
                careerLevel,
                hasJobDescription: Boolean(input.jobDescription?.trim()),
                analysisDateText,
                futureDates,
                cvLanguage: headerAudit.cvLanguage,
                rawHeaderText: rawHeaderLines,
                parsedCvText: input.parsedCvText,
                headerIssuesText: headerIssuesList.join(' '),
                contextualSignalsText: contextualSignalsList.join(' '),
                proportionNote: proportionAudit.proportionNote,
                repeatedClicheText,
                timelineSummaryText: timelineAudit.map((t) => `${t.period}: ${t.activity} -> ${t.hrNote}`).join('\n'),
                trainingPeriodsText,
                profileText,
                unverifiedClaims: arcOutput.unverifiedProfileClaims ?? [],
                skillsList: bundle.skillsList,
                unlistedProvenSkills: unlistedSkills,
                certificationsText: certEntries.map((c) => `${c.label}${c.organization ? ` — ${c.organization}` : ''}${c.dateRange ? ` | ${c.dateRange}` : ''}`).join('\n'),
                allEntriesSummary: entries.map((e) => ({
                  entryId: e.entryId,
                  label: entryDisplayLabel(e),
                  entryType: e.entryType,
                  dateRange: e.dateRange,
                  arcSummary: arcSummary(e.arc),
                })),
                requirements: usableRequirements,
                supportingData: supportingData.map(({ id, text }) => ({ id, text })),
              }),
              jsonSchema: V53_WAVE2A_JSON_SCHEMA,
              schemaName: 'cv_wave2a_v53',
              schema: V53Wave2AOutputSchema,
              maxCompletionTokens: Math.min(WAVE2_MAX_TOKENS, input.maxCompletionTokens),
              reasoningEffort: 'low',
              label: 'Analisis HR (2A)',
            }).catch((err) => {
              console.warn('[analysis-v5.2] Gelombang 2A gagal; fallback parsial.', err)
              return null
            }),
            focusedEntryIds.length > 0
              ? callStructured({
                  adapter: input.adapter,
                  model: input.model,
                  systemPrompt: V53_WAVE2B_SYSTEM_PROMPT,
                  userPrompt: buildV53Wave2BPrompt({
                    targetRole: input.targetRole,
                    careerLevel,
                    cvLanguage: headerAudit.cvLanguage,
                    analysisDateText,
                    focusedEntries: focusedEntryIds
                      .map((id) => {
                        const p = promptById.get(id)
                        const a = entryById.get(id)
                        return p && a ? { ...p, arcSummary: arcSummary(a.arc) } : null
                      })
                      .filter((x): x is V52PromptEntry & { arcSummary: string } => Boolean(x)),
                  }),
                  jsonSchema: V53_WAVE2B_JSON_SCHEMA,
                  schemaName: 'cv_wave2b_v53',
                  schema: V53Wave2BOutputSchema,
                  maxCompletionTokens: Math.min(WAVE2_MAX_TOKENS, input.maxCompletionTokens),
                  reasoningEffort: 'low',
                  label: 'ARC Terfokus (2B)',
                }).catch((err) => {
                  console.warn('[analysis-v5.2] Gelombang 2B gagal; fallback parsial.', err)
                  return null
                })
              : Promise.resolve(null),
          ])

      const hasTimelineGap = timelineAudit.some((t) => t.kind === 'gap')
      const hasTimelineOverlap = timelineAudit.some((t) => t.kind === 'overlap')
      const hasFutureDates = futureDates.length > 0
      const keepConsistentText = (text: string) =>
        (hasFutureDates || !FAKE_FUTURE_TEXT_RE.test(text)) &&
        (hasTimelineGap || !FAKE_GAP_TEXT_RE.test(text)) &&
        (hasTimelineOverlap || !FAKE_OVERLAP_TEXT_RE.test(text)) &&
        (proportionAudit.orgDominatesWork || !FAKE_ORG_PROPORTION_RE.test(text))

      // Hitung roleFit secara independen lebih dulu agar severeRoleMismatch bisa dipakai clampPriorityByCategory
      if (wave2a && requirementsOutput && usableRequirements.length > 0 && wave2a.matches.length > 0) {
        roleFit = {
          source: usableRequirements[0]!.source,
          targetRole: input.targetRole,
          tooBroad: false,
          requirements: usableRequirements.map((req) => {
            const match = wave2a.matches.find((item) => item.requirementId === req.id)
            const evidenceIds = [...new Set(match?.evidenceEntryIds ?? [])].filter((id) => evidenceLabelById.has(id))
            const resolvedMatch = match?.match ?? 'cannot_assess'
            const evidenceNote = (resolvedMatch === 'proven' || resolvedMatch === 'related') && match?.evidenceNote?.trim()
              ? sanitizeText(match.evidenceNote.trim())
              : null
            const tip = (resolvedMatch === 'related' || resolvedMatch === 'not_shown')
              ? (match?.tip?.trim() ? sanitizeText(match.tip.trim()) : null)
              : null
            return {
              ...req,
              match: resolvedMatch,
              evidenceEntryIds: evidenceIds,
              evidenceLabels: evidenceIds.map((id) => evidenceLabelById.get(id)!),
              evidenceNote,
              tip,
            }
          }),
        }
      }

      if (wave2a) {
        if (wave2a.screeningDecision) {
          screeningDecision = {
            ...wave2a.screeningDecision,
            headline: sanitizeText(wave2a.screeningDecision.headline),
            summary: sanitizeText(wave2a.screeningDecision.summary),
            blockingFactors: wave2a.screeningDecision.blockingFactors.map(sanitizeText).filter(keepConsistentText),
            conclusion: cleanHrConclusion(sanitizeText(wave2a.screeningDecision.conclusion)),
          }
          recruiterVerdict = `${screeningDecision.headline}. ${screeningDecision.summary}`
        }
        aspectSummary = wave2a.aspectSummary.map((row) => {
          const primaryEvidence = sanitizeText(row.primaryEvidence)
          const note = sanitizeText(row.note)
          const fakeTimelineIssue =
            /linimasa|kelengkapan/i.test(row.aspect) &&
            ((!hasTimelineGap && FAKE_GAP_TEXT_RE.test(`${primaryEvidence} ${note}`)) ||
              (!hasTimelineOverlap && FAKE_OVERLAP_TEXT_RE.test(`${primaryEvidence} ${note}`)))
          if (fakeTimelineIssue) {
            return {
              ...row,
              status: row.status === 'perlu_diperbaiki' ? 'cukup' : row.status,
              primaryEvidence: 'Linimasa konsisten',
              note: 'Kronologi waktu rapi dan konsisten tanpa jeda kosong.',
            }
          }
          return {
            ...row,
            primaryEvidence,
            note,
          }
        })
        strengthGroups = wave2a.strengthGroups
          .map((g) => ({
            title: sanitizeText(g.title),
            summary: stripStrengthEvidencePrefix(sanitizeText(g.summary)),
            bullets: g.bullets
              .map((b) => stripStrengthEvidencePrefix(sanitizeText(b)))
              .filter((b) => hasConcreteCvToken(b, cvNormalized)),
          }))
          .filter((g) => g.bullets.length > 0 || hasConcreteCvToken(g.summary, cvNormalized))

        const priorityCtx = {
          hasJobDescription: Boolean(input.jobDescription?.trim()),
          profileWordCount: profile.words,
          hasUnverifiedProfileClaims: (arcOutput.unverifiedProfileClaims?.length ?? 0) > 0,
          severeRoleMismatch: isSevereRoleMismatch(roleFit),
        }
        priorityTable = wave2a.priorityTable
          .filter((p) => keepConsistentText(`${p.fix} ${p.reason}`))
          .map((p, idx) => ({
            ...p,
            order: idx + 1,
            priority: clampPriorityByCategory(p.priority, p.category, priorityCtx),
            fix: sanitizeText(p.fix),
            reason: sanitizeText(p.reason),
          }))
        if (wave2a.sectionAudits) {
          const sa = wave2a.sectionAudits
          let guardedReadyParagraph: string | null = null
          if (sa.profile?.readyParagraph?.trim()) {
            const guardedProf = guardProseBlock({
              entryId: 'profile',
              text: sa.profile.readyParagraph,
              beforeText: profileText,
              allowedFactText: `${input.parsedCvText}\n${input.targetRole}`,
            })
            interventions.push(...guardedProf.interventions)
            guardedReadyParagraph = guardedProf.text
            if (guardedProf.text && profileText.trim()) {
              profileDraft = {
                beforeText: profileText,
                afterText: guardedProf.text,
                improvementNote: null,
                status: guardedProf.status,
                highlights: guardedProf.highlights,
              }
            }
          }
          const allowedSkillSet = new Set([
            ...bundle.skillsList.map((s) => normalizeText(s)),
            ...unlistedSkills.map((s) => normalizeText(s)),
          ])
          sectionAudits = {
            header: sa.header ? {
              ...sa.header,
              priority: clampPriorityByCategory(sa.header.priority, 'contact_format', priorityCtx) === 'low' && sa.header.issues.some((i) => /alamat|nik|privasi/i.test(i))
                ? clampPriorityByCategory(sa.header.priority, 'privacy', priorityCtx)
                : clampPriorityByCategory(sa.header.priority, 'contact_format', priorityCtx),
              whatWorks: sa.header.whatWorks.map(sanitizeText),
              issues: sa.header.issues.map(sanitizeText).filter(keepConsistentText),
              fixes: sa.header.fixes.map(sanitizeText).filter(keepConsistentText),
              exampleBlock: sa.header.exampleBlock && !/\[(?:your|isi|nama|link|url)/i.test(sa.header.exampleBlock)
                ? sa.header.exampleBlock
                : null,
            } : null,
            profile: sa.profile ? {
              ...sa.profile,
              priority: clampPriorityByCategory(sa.profile.priority, 'profile', priorityCtx),
              unverifiedClaims: sa.profile.unverifiedClaims.map((c) => ({
                ...c,
                issue: sanitizeText(c.issue),
                ifTrueAction: sanitizeText(c.ifTrueAction),
                ifFalseAction: sanitizeText(c.ifFalseAction),
              })),
              actionNotes: sa.profile.actionNotes.map(sanitizeText),
              readyParagraph: guardedReadyParagraph,
            } : null,
            skillGroups: sa.skillGroups
              .map((grp) => ({
                ...grp,
                skills: grp.skills.filter((sk) => {
                  const norm = normalizeText(sk)
                  return allowedSkillSet.has(norm) || (norm.length >= 2 && cvNormalized.includes(norm))
                }),
              }))
              .filter((grp) => grp.skills.length > 0),
            educationNotes: sa.educationNotes.map(sanitizeText).filter(keepConsistentText),
            certificationNotes: sa.certificationNotes ? {
              ...sa.certificationNotes,
              issues: sa.certificationNotes.issues.map(sanitizeText).filter(keepConsistentText),
            } : null,
            proportionNote: !proportionAudit.orgDominatesWork && sa.proportionNote && FAKE_ORG_PROPORTION_RE.test(sa.proportionNote)
              ? null
              : (sa.proportionNote ? sanitizeText(sa.proportionNote) : proportionAudit.proportionNote),
          }
        }
        interviewPrep = wave2a.interviewPrep
          .map((item) => ({
            question: sanitizeText(item.question),
            interviewerGoal: sanitizeText(item.interviewerGoal),
            expectedAnswerContains: sanitizeText(item.expectedAnswerContains),
          }))
          .filter((item) => keepConsistentText(`${item.question} ${item.interviewerGoal}`))
          .slice(0, 4)
        structuredChecklist = null
      }

      if (wave2b) {
        confirmationGroups = (wave2b.confirmationGroups ?? []).map((g) => ({
          groupTitle: sanitizeText(g.groupTitle),
          questions: g.questions.map(sanitizeText),
        }))
        for (const focused of wave2b.focusedEntries) {
          const meta = bundle.entries.find((item) => item.entryId === focused.entryId)
          const assessment = entryById.get(focused.entryId)
          if (!meta || !assessment) continue

          const guardedClean = guardDraft({
            entryId: focused.entryId,
            bullets: focused.cleanBullets,
            entrySourceText: meta.sourceText,
            entrySourceUnits: meta.sourceSpanIds.map((spanId) => bundle.spanById.get(spanId)?.text ?? '').filter(Boolean),
            allowedFactText: input.parsedCvText,
            terminologyEquivalents: [],
            sourceSpanIds: meta.sourceSpanIds,
          })
          const guardedGuided = guardDraft({
            entryId: `${focused.entryId}-guided`,
            bullets: focused.guidedBullets,
            entrySourceText: meta.sourceText,
            entrySourceUnits: meta.sourceSpanIds.map((spanId) => bundle.spanById.get(spanId)?.text ?? '').filter(Boolean),
            allowedFactText: input.parsedCvText,
            terminologyEquivalents: [],
            sourceSpanIds: meta.sourceSpanIds,
            allowBracketPlaceholders: true,
          })
          interventions.push(...guardedClean.interventions)

          const cleanBullets = guardedClean.draft?.bullets ?? []
          const guidedBullets = guardedGuided.draft?.bullets ?? []
          if (guardedClean.draft) {
            safeDrafts.push({
              ...guardedClean.draft,
              beforeText: meta.sourceText,
              improvementNote: focused.reframeNote ? sanitizeText(focused.reframeNote) : null,
            })
          }
          const allowedSpans = new Set(meta.sourceSpanIds)
          focusedArcEntries.push({
            entryId: focused.entryId,
            title: entryDisplayLabel(assessment),
            period: assessment.dateRange,
            isOrganization: assessment.entryType === 'organization' || assessment.entryType === 'volunteer',
            statements: focused.statements.map((s) => {
              const validSpanIds = (s.sourceSpanIds ?? []).filter((id) => allowedSpans.has(id))
              const spanTexts = validSpanIds.map((id) => bundle.spanById.get(id)?.text ?? '').filter(Boolean).join(' ')
              const isVerbatim = isVerbatimInSource(s.statement, spanTexts || meta.sourceText)
              return {
                ...s,
                sourceSpanIds: validSpanIds,
                isVerbatim,
                missingInfo: sanitizeText(s.missingInfo),
              }
            }),
            conclusion: sanitizeText(focused.conclusion),
            reframeNote: focused.reframeNote ? sanitizeText(focused.reframeNote) : null,
            beforeText: meta.sourceText,
            cleanBullets,
            guidedBullets,
            optionalQuestions: (focused.optionalQuestions ?? []).map(sanitizeText).slice(0, 2),
            status: guardedClean.draft?.status ?? 'ready',
            highlights: guardedClean.draft?.highlights ?? [],
          })
        }
      }

      // Fallback ke panggilan legacy cv_drafts_v52 bila 2A & 2B tidak menghasilkan data (misal mock test atau outage).
      if (!wave2a && !wave2b) {
        const output = await callStructured({
          adapter: input.adapter,
          model: input.model,
          systemPrompt: V52_DRAFT_SYSTEM_PROMPT,
          userPrompt: buildV52DraftPrompt({
            targetRole: input.targetRole,
            careerLevel,
            cvStatusLabel: CV_STATUS_LABEL[initialStatus],
            prioritySummaries: initialActions.map((action) => `${action.id} | ${action.title}: ${action.finding}`),
            profileContext,
            draftEntries: draftEntryIds.map((id) => {
              const prompt = promptEntries.find((entry) => entry.entryId === id)!
              const assessment = entryById.get(id)!
              return { ...prompt, arcSummary: arcSummary(assessment.arc), leadsPeople: assessment.leadsPeople }
            }),
            allEntries: entries.map((entry) => ({ entryId: entry.entryId, label: entry.label, arcSummary: arcSummary(entry.arc) })),
            requirements: usableRequirements,
            supportingData: supportingData.map(({ id, text }) => ({ id, text })),
          }),
          jsonSchema: V52_DRAFT_JSON_SCHEMA,
          schemaName: 'cv_drafts_v52',
          schema: V52DraftOutputSchema,
          maxCompletionTokens: Math.min(DRAFT_MAX_TOKENS, input.maxCompletionTokens),
          reasoningEffort: 'low',
          label: 'Draf',
        })

        const verdictAllowedText = [
          input.parsedCvText,
          input.targetRole,
          `${initialSummary.clear} ${initialSummary.activityEntries}`,
        ].join('\n')

        if (output.recruiterVerdict?.trim()) {
          const guardedVerdict = guardProseBlock({
            entryId: 'recruiter_verdict',
            text: output.recruiterVerdict,
            allowedFactText: verdictAllowedText,
          })
          interventions.push(...guardedVerdict.interventions)
          recruiterVerdict = guardedVerdict.text
        }

        if (output.recruiterDiagnosis) {
          const s = guardProseBlock({ entryId: 'diag_strength', text: output.recruiterDiagnosis.strengthSummary, allowedFactText: verdictAllowedText })
          const w = guardProseBlock({ entryId: 'diag_weakness', text: output.recruiterDiagnosis.criticalWeakness, allowedFactText: verdictAllowedText })
          const i = guardProseBlock({ entryId: 'diag_impact', text: output.recruiterDiagnosis.upgradeImpact, allowedFactText: verdictAllowedText })
          interventions.push(...s.interventions, ...w.interventions, ...i.interventions)
          if (s.text && w.text && i.text) {
            recruiterDiagnosis = { strengthSummary: s.text, criticalWeakness: w.text, upgradeImpact: i.text }
          }
        }

        substantiveGaps = (output.substantiveGaps ?? []).slice(0, 3)
        const validEntryIds = new Set(entries.map((entry) => entry.entryId))
        entryCritiques = (output.entryCritiques ?? []).filter((c) => validEntryIds.has(c.entryId))
        for (const note of output.priorityNotes ?? []) {
          if (note.actionId && note.contextNote.trim()) {
            priorityNoteByActionId.set(note.actionId, note.contextNote.trim())
          }
        }

        if (profileContext?.needsDraft && output.profileDraft?.trim()) {
          const guardedProfile = guardProseBlock({
            entryId: 'profile',
            text: output.profileDraft,
            beforeText: profileContext.sourceText,
            allowedFactText: `${input.parsedCvText}\n${input.targetRole}`,
          })
          interventions.push(...guardedProfile.interventions)
          if (guardedProfile.text) {
            profileDraft = {
              beforeText: profileContext.sourceText,
              afterText: guardedProfile.text,
              improvementNote: output.profileImprovementNote?.trim() || null,
              status: guardedProfile.status,
              highlights: guardedProfile.highlights,
            }
          }
        }

        for (const id of draftEntryIds) {
          const draft = output.drafts.find((item) => item.entryId === id)
          const meta = bundle.entries.find((item) => item.entryId === id)
          if (!draft || !meta) continue
          const guarded = guardDraft({
            entryId: id,
            bullets: draft.bullets,
            entrySourceText: meta.sourceText,
            entrySourceUnits: meta.sourceSpanIds.map((spanId) => bundle.spanById.get(spanId)?.text ?? '').filter(Boolean),
            allowedFactText: input.parsedCvText,
            terminologyEquivalents: draft.terminologyEquivalents,
            sourceSpanIds: meta.sourceSpanIds,
          })
          interventions.push(...guarded.interventions)
          if (guarded.draft) {
            safeDrafts.push({
              ...guarded.draft,
              beforeText: meta.sourceText,
              improvementNote: draft.improvementNote?.trim() || null,
            })
          }
        }

        if (requirementsOutput && usableRequirements.length > 0) {
          roleFit = {
            source: usableRequirements[0]!.source,
            targetRole: input.targetRole,
            tooBroad: false,
            requirements: usableRequirements.map((req) => {
              const match = output.matches.find((item) => item.requirementId === req.id)
              const evidenceIds = [...new Set(match?.evidenceEntryIds ?? [])].filter((id) => evidenceLabelById.has(id))
              const resolvedMatch = match?.match ?? 'cannot_assess'
              const tip = (resolvedMatch === 'related' || resolvedMatch === 'not_shown')
                ? (match?.tip?.trim() || null)
                : null
              return {
                ...req,
                match: resolvedMatch,
                evidenceEntryIds: evidenceIds,
                evidenceLabels: evidenceIds.map((id) => evidenceLabelById.get(id)!),
                evidenceNote: null,
                tip,
              }
            }),
          }
        }
      }

      if (draftEntryIds.length > 0 && safeDrafts.length === 0) draftsStatus = 'unavailable'
      if (draftEntryIds.length > 0 && safeDrafts.length > 0) draftsStatus = 'ready'
    } catch (error) {
      console.warn('[analysis-v5.2] Gelombang 2 gagal; draf dan kecocokan posisi disembunyikan.', error)
      if (draftEntryIds.length > 0) draftsStatus = 'unavailable'
    }
  }
  if (input.model !== 'mock-model' && !roleFit && requirementsOutput && usableRequirements.length > 0) {
    roleFit = {
      source: usableRequirements[0]!.source,
      targetRole: input.targetRole,
      tooBroad: false,
      requirements: usableRequirements.map((req) => {
        const reqTokens = normalizeText(req.text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length >= 4)
        const matchingEntries = entries.filter((e) => {
          const hay = normalizeText(`${e.label} ${e.arc.action.methods.join(' ')} ${metaById.get(e.entryId)?.sourceText ?? ''}`)
          return reqTokens.filter((t) => hay.includes(t)).length >= 2
        })
        const evIds = matchingEntries.slice(0, 2).map((e) => e.entryId)
        return {
          ...req,
          match: evIds.length > 0 ? 'related' : 'not_shown',
          evidenceEntryIds: evIds,
          evidenceLabels: evIds.map((id) => {
            const found = entries.find((e) => e.entryId === id)
            return found ? entryDisplayLabel(found) : id
          }),
          evidenceNote: null,
          tip: evIds.length === 0 ? `Tambahkan bukti nyata yang mendukung "${req.text}".` : null,
        }
      }),
    }
  }
  if (!roleFit && requirementsOutput?.tooBroad) {
    roleFit = { source: 'title_estimate', targetRole: input.targetRole, tooBroad: true, requirements: [] }
  }

  // ---- Temuan, tindakan, dan status akhir (dengan roleFit & Role-Mismatch Gate) ----
  const findings = buildFindings({ ...plannerBase, roleFit })
  const priorities = planActions(findings, entries, { cvLanguage: headerAudit.cvLanguage }).map((action) => ({
    ...action,
    contextNote: priorityNoteByActionId.get(action.id) ?? null,
  }))
  const minorFixes = planMinorFixes(findings, priorities, entries)
  const summary = summarizeEvidence(entries.map((entry) => entry.evidenceClarity))
  let cvStatus = computeCvStatus({
    summary,
    findings,
    primaryClarities: entries.filter((entry) => entry.isPrimary).map((entry) => entry.evidenceClarity),
  })
  const severeRoleMismatch = isSevereRoleMismatch(roleFit)
  if (severeRoleMismatch && (cvStatus === 'strong_and_ready' || cvStatus === 'strong_needs_polish')) {
    cvStatus = 'needs_focused_revision'
  }
  if (severeRoleMismatch && screeningDecision && (screeningDecision.status === 'ready' || screeningDecision.status === 'shortlist_after_revision')) {
    screeningDecision = { ...screeningDecision, status: 'needs_substantive_fix' }
  }

  const workYears = totalWorkYears(entries.filter((entry) => entry.entryType === 'work').map((entry) => entry.dateRange))
  const validSpanIds = new Set(bundle.spans.map((span) => span.id))
  const strengths = arcOutput.strengths
    .map((item) => ({ text: item.text, sourceSpanIds: item.sourceSpanIds.filter((id) => validSpanIds.has(id)) }))
    .filter((item) => item.sourceSpanIds.length > 0)
    .slice(0, 5)

  // Anti-silent-fallback V5.3: untuk eksekusi nyata (!mock-model), pastikan screeningDecision & struktur 10 bagian selalu terisi.
  if (input.model !== 'mock-model' && !screeningDecision && entries.length > 0) {
    const hasJd = Boolean(input.jobDescription?.trim())
    const blockingFactors = [
      ...(severeRoleMismatch ? [`Bukti pengalaman & keahlian inti untuk posisi "${input.targetRole}" belum terlihat memadai di CV.`] : []),
      ...priorities.slice(0, 3).map((p) => `${p.title}: ${p.finding}`),
    ]
      .map((s) => (s.length <= 400 ? s : `${s.slice(0, 399).trimEnd()}…`))
      .slice(0, 4)
    screeningDecision = {
      status: severeRoleMismatch
        ? 'needs_substantive_fix'
        : cvStatus === 'strong_and_ready'
          ? 'ready'
          : cvStatus === 'strong_needs_polish'
            ? 'shortlist_after_revision'
            : 'needs_substantive_fix',
      headline: severeRoleMismatch
        ? `Pengalaman kamu terstruktur, tetapi bukti inti untuk ${input.targetRole} belum terlihat`
        : CV_STATUS_LABEL[cvStatus],
      summary: recruiterVerdict || formatEvidenceSummary(summary),
      blockingFactors,
      conclusion: severeRoleMismatch
        ? `Jika tetap melamar sebagai ${input.targetRole}, tambahkan proyek atau bukti nyata yang relevan dengan posisi tersebut. Jika ingin melamar lebih cepat, pertimbangkan posisi lain yang langsung selaras dengan bukti terkuat di CV kamu.`
        : `Secara umum ${formatEvidenceSummary(summary).toLowerCase()}. Selesaikan prioritas perbaikan di bawah sebelum mengirim CV.`,
      isConditionalWithoutJd: !hasJd,
    }
    if (aspectSummary.length === 0) {
      aspectSummary = [
        { aspect: 'Relevansi pengalaman', status: severeRoleMismatch ? 'perlu_diperbaiki' : 'cukup', primaryEvidence: `${summary.clear}/${summary.activityEntries} pengalaman jelas`, note: severeRoleMismatch ? 'Belum langsung selaras dengan posisi target.' : 'Pengalaman inti sudah terbaca.' },
        { aspect: 'Kredibilitas klaim', status: (arcOutput.unverifiedProfileClaims?.length ?? 0) > 0 ? 'perlu_diverifikasi' : 'kuat', primaryEvidence: 'Bukti pengalaman CV', note: (arcOutput.unverifiedProfileClaims?.length ?? 0) > 0 ? 'Ada klaim profil tanpa bukti kerja.' : 'Klaim selaras dengan pengalaman.' },
        { aspect: 'Bukti hasil', status: summary.clear >= Math.ceil(summary.activityEntries / 2) ? 'cukup' : 'perlu_diperbaiki', primaryEvidence: `${summary.clear} pengalaman punya hasil`, note: 'Tonjolkan keluaran dan dampak nyata.' },
        { aspect: 'Struktur & keterbacaan', status: findings.some((f) => f.category === 'readability') ? 'perlu_diperbaiki' : 'kuat', primaryEvidence: 'Format bullet CV', note: 'Bullet ringkas memudahkan pemindaian cepat.' },
        { aspect: 'Kelengkapan & linimasa', status: findings.some((f) => f.category === 'completeness') ? 'perlu_diperbaiki' : 'kuat', primaryEvidence: 'Periode & sertifikasi', note: 'Pastikan periode dan level bahasa lengkap.' },
        { aspect: 'Kata kunci ATS', status: headerIssuesList.length > 0 ? 'cukup' : 'kuat', primaryEvidence: `${bundle.skillsList.length} skill terdeteksi`, note: 'Kelompokkan keahlian sesuai bidang.' },
      ]
    }
    if (strengthGroups.length === 0 && strengths.length > 0) {
      strengthGroups = [{ title: 'Modal Utama di CV', summary: strengths[0]!.text, bullets: strengths.slice(1).map((s) => s.text) }]
    }
    if (priorityTable.length === 0 && priorities.length > 0) {
      priorityTable = priorities.map((p, idx) => ({
        order: idx + 1,
        fix: `${actionDisplayTitle(p.title)} — ${p.instruction}`,
        priority: severeRoleMismatch && idx === 0 ? 'high' : 'medium',
        category: 'other',
        reason: p.reason,
      }))
    }
    if (!sectionAudits) {
      sectionAudits = {
        header: { priority: 'low', whatWorks: [], issues: headerIssuesList, fixes: [], exampleBlock: null },
        profile: profileText ? { priority: profile.words > PROFILE_MAX_WORDS ? 'medium' : 'low', unverifiedClaims: [], actionNotes: [], readyParagraph: profileDraft?.afterText ?? null } : null,
        skillGroups: bundle.skillsList.length > 0 ? [{ category: 'Keahlian Terdeteksi', skills: bundle.skillsList.slice(0, 20) }] : [],
        educationNotes: [],
        certificationNotes: null,
        proportionNote: proportionAudit.proportionNote,
      }
    }
    if (focusedArcEntries.length === 0 && safeDrafts.length > 0) {
      for (const d of safeDrafts) {
        const ass = entries.find((e) => e.entryId === d.entryId)
        if (!ass) continue
        focusedArcEntries.push({
          entryId: d.entryId,
          title: entryDisplayLabel(ass),
          period: ass.dateRange,
          isOrganization: ass.entryType === 'organization' || ass.entryType === 'volunteer',
          statements: [],
          conclusion: d.improvementNote || 'Susun kalimat dengan pola Aksi – Hasil – Konteks agar kontribusimu cepat terbaca HR.',
          reframeNote: d.improvementNote ?? null,
          beforeText: d.beforeText ?? metaById.get(d.entryId)?.sourceText ?? '',
          cleanBullets: d.bullets,
          guidedBullets: [],
          optionalQuestions: [],
          status: d.status,
          highlights: d.highlights,
        })
      }
    }
    structuredChecklist = null
  }

  const result: GlobalCvAnalysisV52 = {
    version: 'v5.2',
    candidateContext: {
      careerLevel,
      targetRole: input.targetRole,
      hasJobDescription: Boolean(input.jobDescription?.trim()),
      levelNote: careerLevelNote(careerLevel, workYears),
    },
    documentHealth: {
      readable: plannerBase.documentHealth.readable,
      source: input.visualUsed ? 'vision' : input.nativeSourceText?.trim() ? 'native' : 'ocr',
      warnings,
    },
    evidenceSummary: summary,
    cvStatus,
    recruiterVerdict,
    recruiterDiagnosis,
    strengths,
    entries,
    entryCritiques,
    roleFit,
    findings,
    priorities,
    substantiveGaps,
    minorFixes,
    profileDraft,
    safeDrafts: safeDrafts.slice(0, 4),
    draftsStatus,
    screeningDecision,
    aspectSummary,
    strengthGroups,
    priorityTable,
    timelineAudit,
    sectionAudits,
    focusedArcEntries: focusedArcEntries.slice(0, 4),
    goalAsResultExamples,
    confirmationGroups,
    interviewPrep,
    structuredChecklist,
    provenance: {
      rubricVersion: 'v5.2',
      promptVersion: V5_2_PROMPT_VERSION,
      validatorVersion: V52_VALIDATOR_VERSION,
      guardrailInterventions: interventions,
    },
  }

  const validated = GlobalCvAnalysisV52Schema.safeParse(result)
  if (!validated.success) {
    console.error('[analysis-v5.2] Hasil akhir tidak lolos skema:', describeSchemaIssues(validated.error.issues))
    throw new AIError('Backend gagal membentuk hasil akhir assessment V5.2.')
  }
  return { result: validated.data, candidateName }
}
