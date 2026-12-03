/**
 * Normalisasi bentuk output AI sebelum validasi skema (master Bagian 4, "Penyesuaian
 * untuk DeepSeek :fast"). Hanya koreksi BENTUK yang aman; isi tidak pernah dikarang.
 *
 * - Teks yang dibungkus ```json ... ``` atau diapit teks lain diambil objek JSON-nya.
 * - String dipecah menjadi array untuk key yang seharusnya array.
 * - `null` dibuang (kecuali key yang memang boleh null) agar nilai default skema berlaku.
 * - Nilai enum dirapikan: huruf kecil, spasi dan tanda hubung menjadi garis bawah.
 */

export interface NormalizeOptions {
  /** Key yang nilainya harus array. String akan dipecah per baris atau butir. */
  arrayKeys: ReadonlySet<string>
  /** Key yang boleh bernilai null. Selain ini, null dibuang. */
  nullableKeys?: ReadonlySet<string>
  /** Key yang berisi enum dan perlu dirapikan. */
  enumKeys?: ReadonlySet<string>
}

/** Mengambil objek JSON pertama dari teks respons AI. null bila tidak ditemukan. */
export function parseJsonLoose(raw: unknown): unknown {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string') return null
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start < 0 || end <= start) return null
    try {
      return JSON.parse(text.slice(start, end + 1))
    } catch {
      return null
    }
  }
}

function splitToArray(value: string): string[] {
  return value
    .split(/\r?\n|^\s*[-•●▪◦*]\s+/m)
    .flatMap((line) => line.split(/\s*[•●▪◦]\s*/))
    .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
}

function tidyEnum(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

const V52_MAX_STRING_LEN: Readonly<Record<string, number>> = {
  headline: 320,
  summary: 600,
  conclusion: 650,
  primaryEvidence: 380,
  note: 450,
  fix: 420,
  reason: 500,
  statement: 550,
  missingInfo: 420,
  question: 400,
  interviewerGoal: 420,
  expectedAnswerContains: 900,
  tip: 250,
}

/** Potong string yang kepanjangan di batas kata tanpa menambah ellipsis agar tidak memicu placeholder guard. */
function clipNormalizedString(value: string, max: number): string {
  const trimmed = value.trim()
  if (trimmed.length <= max) return trimmed
  const slice = trimmed.slice(0, max)
  const lastSpace = slice.lastIndexOf(' ')
  return (lastSpace >= Math.floor(max * 0.6) ? slice.slice(0, lastSpace) : slice).trimEnd()
}

export function normalizeAiShape(value: unknown, options: NormalizeOptions, key = '', parentKey = ''): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== null && item !== undefined)
      // Item string di dalam array tidak dipecah lagi; enum per item tetap dirapikan.
      .map((item) => (typeof item === 'string'
        ? (options.enumKeys?.has(key) ? tidyEnum(item) : item)
        : normalizeAiShape(item, options, key, parentKey)))
  }
  if (typeof value === 'string') {
    if (options.arrayKeys.has(key)) return splitToArray(value)
    if (options.enumKeys?.has(key) || (key === 'category' && parentKey === 'priorityTable')) return tidyEnum(value)
    const maxLen = key === 'summary' && parentKey === 'screeningDecision' ? 900 : V52_MAX_STRING_LEN[key]
    return maxLen ? clipNormalizedString(value, maxLen) : value
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      if (childValue === null) {
        if (options.nullableKeys?.has(childKey)) out[childKey] = null
        continue
      }
      if (childValue === undefined) continue
      out[childKey] = normalizeAiShape(childValue, options, childKey, key)
    }
    return out
  }
  return value
}

/** Ringkasan galat zod yang singkat, dipakai di prompt repair. */
export function describeSchemaIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>, max = 8): string[] {
  return issues.slice(0, max).map((issue) => `${issue.path.map(String).join('.') || '(root)'}: ${issue.message}`)
}

/** Key array pada output V5.2 (ARC, kebutuhan posisi, draf). */
export const V52_ARRAY_KEYS: ReadonlySet<string> = new Set([
  'entries', 'labels', 'methods', 'sourceSpanIds', 'results', 'scopeEvidence', 'keyCompetencies',
  'strengths', 'matchedSkills', 'goalAsResultExamples', 'unverifiedProfileClaims',
  'requirements', 'substantiveGaps', 'entryCritiques', 'priorityNotes',
  'drafts', 'bullets', 'terminologyEquivalents', 'matches', 'evidenceEntryIds',
  'blockingFactors', 'aspectSummary', 'strengthGroups', 'priorityTable',
  'whatWorks', 'issues', 'fixes', 'unverifiedClaims', 'actionNotes', 'skillGroups', 'skills', 'educationNotes',
  'focusedEntries', 'statements', 'cleanBullets', 'guidedBullets', 'optionalQuestions', 'confirmationGroups', 'questions', 'interviewPrep',
  'highPriority', 'mediumPriority', 'lowPriority', 'finalCheck',
])
export const V52_NULLABLE_KEYS: ReadonlySet<string> = new Set([
  'identity', 'profile', 'recruiterVerdict', 'recruiterDiagnosis',
  'profileDraft', 'profileImprovementNote', 'improvementNote', 'evidenceNote', 'tip',
  'screeningDecision', 'sectionAudits', 'header', 'certificationNotes',
  'exampleBlock', 'readyParagraph', 'exampleBefore', 'exampleAfter', 'proportionNote',
  'period', 'reframeNote', 'structuredChecklist',
])
export const V52_ENUM_KEYS: ReadonlySet<string> = new Set([
  'status', 'type', 'reliability', 'importance', 'match',
  'priority', 'actionLabel', 'resultLevel', 'contextLabel', 'relevance',
])

export function normalizeV52Output(raw: unknown): unknown {
  const parsed = parseJsonLoose(raw)
  if (parsed === null) return null
  return normalizeAiShape(parsed, {
    arrayKeys: V52_ARRAY_KEYS,
    nullableKeys: V52_NULLABLE_KEYS,
    enumKeys: V52_ENUM_KEYS,
  })
}
