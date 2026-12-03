import { normalizeText } from './claim-normalize'
import { splitArcSourceUnits } from './arc-units'
import {
  buildArcEntryList,
  stripLeadingEntryHeader,
  type V4ReaderSectionLite,
} from './reader-helpers'
export interface V5SourceSpan {
  id: string
  sectionId: string
  sectionTitle: string
  entryId?: string
  order: number
  text: string
  normalizedText: string
  source: 'native' | 'ocr' | 'vision'
}

export interface V5BuiltEntryMeta {
  entryId: string
  entryKind: 'work' | 'internship' | 'project' | 'organization'
  sectionId: string
  sectionTitle: string
  sourceLabel: string
  sourceOrganization: string | null
  sourceDateRange: string | null
  sourceFormat: 'bullets' | 'paragraph'
  sourceText: string
  sourceSpanIds: string[]
}

export interface V5SourceSpanBundle {
  spans: V5SourceSpan[]
  spanById: Map<string, V5SourceSpan>
  entries: V5BuiltEntryMeta[]
  profileSection: { sectionId: string; sourceTitle: string; sourceText: string; spanIds: string[] } | null
  skillSpans: V5SourceSpan[]
  skillsList: string[]
}

const CONTACT_ONLY_TITLE = /^(?:kontak|contact(?:\s+info(?:rmation)?)?|data\s+diri|personal\s+info(?:rmation)?)$/i
const SUMMARY_PROFILE_TITLE = /\b(?:ringkasan|summary|tentang\s+saya|about\s+me|profil\s+profesional|professional\s+profile|career\s+objective|objective|profil)\b/i
const SKILLS_SECTION_TITLE = /\b(?:keahlian|keterampilan|skills?|kompetensi|tools?|teknologi)\b/i
const ORGANIZATION_TITLE = /\b(?:organisasi|organizations?|kepanitiaan|committee|relawan|volunteer|kemahasiswaan|ekstrakurikuler)\b/i
const PROJECT_TITLE = /\b(?:proyek|projects?|portofolio|portfolio|skripsi|thesis|capstone)\b/i
const THESIS_OR_PROJECT_LABEL = /\b(?:thesis|skripsi|tugas\s+akhir|final\s+project|case\s+study|studi\s+kasus|proyek|project|capstone)\b/i
const INTERN_MARKER = /\b(?:magang|intern|internship|praktik\s+kerja)\b/i

const WORK_ROLE_MARKER = /\b(?:staff|staf|officer|analyst|engineer|developer|designer|admin|administrator|accountant|akuntan|teacher|guru|dosen|perawat|dokter|bidan|nurse|manager|specialist|coordinator|consultant|auditor|associate|executive|assistant|supervisor|lead|technician|teknisi|operator|sales|marketing)\b/i

function classifyEntryKind(
  section: V4ReaderSectionLite | undefined,
  sectionTitle: string,
  label: string,
  organization: string | null,
): 'work' | 'internship' | 'project' | 'organization' {
  if (section?.semanticTypes.includes('projects') || PROJECT_TITLE.test(sectionTitle) || THESIS_OR_PROJECT_LABEL.test(label)) {
    return 'project'
  }
  if (INTERN_MARKER.test(`${sectionTitle} ${label} ${organization ?? ''}`)) {
    return 'internship'
  }
  if (section?.semanticTypes.includes('experience') && WORK_ROLE_MARKER.test(label)) {
    return 'work'
  }
  if (section?.semanticTypes.includes('organization') || ORGANIZATION_TITLE.test(sectionTitle)) {
    return 'organization'
  }
  return 'work'
}

const PURE_SKILL_HEADER_LINE = /^(?:hard\s*skills?(?:\s*\/\s*tools?)?|soft\s*skills?|productivity\s*tools?|skills?|keahlian|keterampilan|tools?|kompetensi)\s*:?\s*$/i
const CATEGORY_PREFIX_RE = /^[^():]{2,60}:\s+(.+)$/
const NON_SKILL_PAREN_RE = /^(?:coursework|basic|intermediate|advanced|native|fluent|beginner)$/i
const NON_SKILL_PHRASE_RE = /\b(?:and|dan|support|drafting|learning)\b/i
const FALLBACK_YEAR_RE = /(?<![:/-])\b((?:19|20)\d{2}(?:\s*[-–—]\s*(?:(?:19|20)\d{2}|sekarang|saat\s+ini|present))?)\b/i
const THESIS_LABEL_RE = /\b(?:thesis|skripsi|tugas\s+akhir)\b/i

function splitTopLevelCommas(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!
    if (ch === '(') depth += 1
    else if (ch === ')' && depth > 0) depth -= 1
    else if (depth === 0 && (ch === ',' || ch === ';' || ch === '|' || ch === '•' || ch === '●' || ch === '▪' || ch === '◦' || ch === '‣' || ch === '⁃')) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

function cleanSkillToken(raw: string): string {
  return raw.replace(/^[\s.,:;!?-]+|[\s.,:;!?-]+$/g, '').trim()
}

export function extractSkillTokensFromText(text: string): string[] {
  const rawItems: string[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.replace(/^\s*[•●▪◦‣⁃-]\s*/, '').trim()
    if (!line || PURE_SKILL_HEADER_LINE.test(line)) continue

    // Hapus prefix kategori seperti "Data Analysis & Visualization : SQL, Python"
    // tanpa merusak angka bertitik dua seperti "ISO 31000:2018".
    const catMatch = line.match(CATEGORY_PREFIX_RE)
    if (catMatch?.[1]) {
      const prefix = line.slice(0, line.indexOf(':')).trim()
      if (!/\d$/.test(prefix)) line = catMatch[1].trim()
    }

    for (const part of splitTopLevelCommas(line)) {
      const trimmed = cleanSkillToken(part)
      if (!trimmed) continue
      const parenMatch = trimmed.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/)
      if (parenMatch) {
        const main = cleanSkillToken(parenMatch[1]!)
        if (main) rawItems.push(main)
        const inner = parenMatch[2]!.trim()
        const innerWords = inner.split(/\s+/).filter(Boolean).length
        const isMetaNote = NON_SKILL_PAREN_RE.test(inner) || (innerWords >= 4 && NON_SKILL_PHRASE_RE.test(inner))
        if (!isMetaNote) {
          for (const sub of inner.split(/[,;/]+/)) {
            const cleanedSub = cleanSkillToken(sub)
            if (cleanedSub) rawItems.push(cleanedSub)
          }
        }
      } else {
        rawItems.push(trimmed)
      }
    }
  }

  const seen = new Set<string>()
  const out: string[] = []
  for (const item of rawItems) {
    if (item.length < 2 || item.length > 60) continue
    const key = item.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
    if (out.length >= 60) break
  }
  return out
}

const CONTACT_LINE_RE = /(@[a-z0-9.-]+\.[a-z]{2,}|(?:\+?62|0)\d[\d\s-]{7,}|https?:\/\/\S+|^(?:alamat|address|phone|telepon|hp|wa|whatsapp|email|e-mail|linkedin|github|portofolio|portfolio)\s*:)/i

function stripContactLinesFromProfile(text: string): string {
  const kept = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => {
      if (!line) return false
      if (CONTACT_LINE_RE.test(line)) return false
      return true
    })
  const joined = kept.join('\n').trim()
  return joined.length >= 20 ? joined : text.trim()
}

export function buildSourceSpans(options: {
  readerSections: V4ReaderSectionLite[]
  nativeSourceText?: string
  visualUsed?: boolean
}): V5SourceSpanBundle {
  const source: 'native' | 'ocr' | 'vision' = options.visualUsed
    ? 'vision'
    : options.nativeSourceText?.trim()
      ? 'native'
      : 'ocr'

  const spans: V5SourceSpan[] = []
  const spanById = new Map<string, V5SourceSpan>()
  const pushSpan = (span: V5SourceSpan) => {
    spans.push(span)
    spanById.set(span.id, span)
  }

  // 1. Profile section
  let profileSection: V5SourceSpanBundle['profileSection'] = null
  const profCandidate = options.readerSections.find(s =>
    !CONTACT_ONLY_TITLE.test(s.sourceTitle.trim())
    && (s.semanticTypes.some(t => t === 'profile' || t === 'summary') || SUMMARY_PROFILE_TITLE.test(s.sourceTitle))
    && (s.content?.trim().split(/\s+/).length ?? 0) >= 8,
  )
  if (profCandidate?.content?.trim()) {
    const cleanProfileText = stripContactLinesFromProfile(profCandidate.content.trim())
    const units = splitArcSourceUnits(cleanProfileText).units
    const profSpanIds: string[] = []
    units.forEach((unitText, idx) => {
      const id = `PROF-S${idx}`
      profSpanIds.push(id)
      pushSpan({
        id,
        sectionId: 'PROF',
        sectionTitle: profCandidate.sourceTitle,
        order: idx,
        text: unitText.slice(0, 1500),
        normalizedText: normalizeText(unitText).slice(0, 1500),
        source,
      })
    })
    profileSection = {
      sectionId: 'PROF',
      sourceTitle: profCandidate.sourceTitle,
      sourceText: cleanProfileText,
      spanIds: profSpanIds,
    }
  }

  // 2. Experience / Project / Organization entries (deterministic via buildArcEntryList)
  const arcEntries = buildArcEntryList(options.readerSections)
  const readerMetaByLabel = new Map<string, {
    section: V4ReaderSectionLite
    organization: string | null
    dateRange: string | null
  }>()
  const educationDateBySection = new Map<string, string>()
  for (const sec of options.readerSections) {
    const isEdu = sec.semanticTypes.includes('education') || /\b(?:pendidikan|education)\b/i.test(sec.sourceTitle)
    for (const ent of sec.entries) {
      if (isEdu && ent.dateRange?.trim() && !educationDateBySection.has(sec.sourceTitle.trim().toLowerCase())) {
        educationDateBySection.set(sec.sourceTitle.trim().toLowerCase(), ent.dateRange.trim())
      }
      readerMetaByLabel.set(ent.label.trim().toLowerCase(), {
        section: sec,
        organization: ent.organization,
        dateRange: ent.dateRange,
      })
    }
  }

  const entries: V5BuiltEntryMeta[] = arcEntries.map((arc, idx) => {
    const meta = readerMetaByLabel.get(arc.label.trim().toLowerCase())
    const entryKind = classifyEntryKind(
      meta?.section,
      arc.sectionTitle,
      arc.label,
      meta?.organization ?? null,
    )
    const prefix = entryKind === 'organization' ? 'ORG' : entryKind === 'project' ? 'PRJ' : 'EXP'
    const entryId = `${prefix}${idx}`
    const sectionId = `SEC-${prefix}`
    const spanIds: string[] = []

    arc.units.forEach((rawUnit, uIdx) => {
      const cleaned = stripLeadingEntryHeader(rawUnit, meta?.organization ?? null, arc.label)
      if (!cleaned) return
      const spanId = `${entryId}-S${uIdx}`
      spanIds.push(spanId)
      pushSpan({
        id: spanId,
        sectionId,
        sectionTitle: arc.sectionTitle,
        entryId,
        order: uIdx,
        text: cleaned.slice(0, 1500),
        normalizedText: normalizeText(cleaned).slice(0, 1500),
        source,
      })
    })

    const combinedText = arc.units
      .map(u => stripLeadingEntryHeader(u, meta?.organization ?? null, arc.label))
      .filter(Boolean)
      .join(arc.format === 'bullets' ? '\n• ' : ' ')

    const inheritedEduDate = THESIS_LABEL_RE.test(arc.label)
      ? (educationDateBySection.get(arc.sectionTitle.trim().toLowerCase()) ?? null)
      : null
    const fallbackYear = !meta?.dateRange?.trim() && !inheritedEduDate
      ? (`${arc.label} ${meta?.organization ?? ''}`.match(FALLBACK_YEAR_RE)?.[1] ?? null)
      : null

    return {
      entryId,
      entryKind,
      sectionId,
      sectionTitle: arc.sectionTitle,
      sourceLabel: arc.label,
      sourceOrganization: meta?.organization ?? null,
      sourceDateRange: meta?.dateRange?.trim() || inheritedEduDate || fallbackYear,
      sourceFormat: arc.format,
      sourceText: combinedText.slice(0, 5000) || arc.label,
      sourceSpanIds: spanIds,
    }
  })

  // 3. Skills section
  const skillSpans: V5SourceSpan[] = []
  const skillTexts: string[] = []
  options.readerSections
    .filter(s => s.semanticTypes.includes('skills') || SKILLS_SECTION_TITLE.test(s.sourceTitle))
    .forEach((sec, sIdx) => {
      const text = [sec.content ?? '', ...sec.entries.map(e => `${e.label} ${e.content ?? ''}`)].join('\n').trim()
      if (!text) return
      skillTexts.push(text)
      const id = `SKL-S${sIdx}`
      const span: V5SourceSpan = {
        id,
        sectionId: 'SKL',
        sectionTitle: sec.sourceTitle,
        order: sIdx,
        text: text.slice(0, 1500),
        normalizedText: normalizeText(text).slice(0, 1500),
        source,
      }
      skillSpans.push(span)
      pushSpan(span)
    })

  const skillsList = extractSkillTokensFromText(skillTexts.join('\n'))

  return {
    spans,
    spanById,
    entries,
    profileSection,
    skillSpans,
    skillsList,
  }
}
