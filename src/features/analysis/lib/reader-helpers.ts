import { z } from 'zod'

import { splitArcSourceUnits, type ArcSourceUnits } from './arc-units'
import { escapeRegExp, normalizeText } from './claim-normalize'
import { CvReaderOutputSchema } from '../schemas/cv-reader.schema'
import type { AIAdapter } from '@/lib/ai'

export interface V4AssessmentStageInput {
  adapter: AIAdapter
  parsedCvText: string
  /** Immutable PDF text layer for text-first analyses; absent on visual recovery. */
  nativeSourceText?: string
  readerWarnings: string[]
  /** Nilai pipeline_state (checkpoint) — sumber data section reader. */
  readerSections: unknown
  targetRole: string
  careerLevel: string
  jobDescription: string | null
  maxCompletionTokens: number
  model?: string
}

const ReaderCheckpointSchema = z.object({
  version: z.number(),
  stage: z.string(),
  readerOutput: CvReaderOutputSchema,
})

/** Baca kode warning reader dari checkpoint pipeline_state (reuse path). */
export function readV4ReaderWarnings(pipelineState: unknown): string[] {
  const parsed = ReaderCheckpointSchema.safeParse(pipelineState)
  if (!parsed.success) return []
  return parsed.data.readerOutput.warnings
    .map(warning => warning.code)
    .slice(0, 30)
}

/** Baca nama kandidat dari checkpoint reader — candidate dibangun kode. */
export function readV4CandidateName(pipelineState: unknown): string | null {
  const parsed = ReaderCheckpointSchema.safeParse(pipelineState)
  if (!parsed.success) return null
  return parsed.data.readerOutput.candidate.name
}

export interface V4ReaderSectionLite {
  sourceTitle: string
  semanticTypes: string[]
  /** Konten mentah section dari checkpoint (tidak selalu tersedia di fixture test). */
  content?: string
  entries: Array<{ label: string; organization: string | null; dateRange: string | null; content?: string }>
}

export interface V4ArcEntry {
  index: number
  label: string
  sectionTitle: string
  format: ArcSourceUnits['format']
  units: string[]
  intro?: string
}

const ACTIVITY_SECTION_TITLE = /\b(?:pengalaman|experience|organisasi|organization|proyek|project|pencapaian|prestasi|penghargaan|achievement|award|relawan|volunteer|kegiatan|event)\b/i
const NON_ACTIVITY_SECTION_TITLE = /\b(?:profil|profile|ringkasan|summary|pendidikan|education|sertifikasi|certification|pelatihan|training|keahlian|keterampilan|skills?|bahasa|languages?|kontak|contact|additional\s+information|informasi\s+tambahan|publikasi|publications?|hobi|hobbies|minat|interests?|referensi|references?)\b/i
const DESCRIPTION_VERB = /\b(?:melakukan|membuat|membangun|mengembangkan|merancang|menyusun|mengelola|memimpin|membantu|berkoordinasi|menangani|menganalisis|menilai|menguji|meneliti|melatih|mengintegrasikan|menghasilkan|mencapai|meraih|memenangkan|terpilih|bertugas|berperan|bertanggung|terlibat|berkontribusi|built|created|developed|designed|managed|led|delivered|analyzed|analysed|implemented|trained|integrated|achieved|won|selected|supported|assisted|collaborated|worked|participated|responsible)\b/i
const INDONESIAN_ACTION_WORD = /\b(?:meng|men|mem|ber)[a-z]{4,}\b/i
const ACTIVITY_TYPES = new Set(['experience', 'organization', 'projects', 'volunteer', 'events', 'awards'])
const THESIS_BLOCK_PATTERN = /(?:^|\n)\s*((?:thesis|skripsi|tugas akhir|final project)\s*:[^\n]*(?:\n\s*(?:[•●▪◦‣⁃*]|\-|\d{1,2}[.)]).*)+)/i

function isActivitySection(section: V4ReaderSectionLite): boolean {
  const titleIsActivity = ACTIVITY_SECTION_TITLE.test(section.sourceTitle)
  const titleIsNonActivity = NON_ACTIVITY_SECTION_TITLE.test(section.sourceTitle)
  if (titleIsNonActivity && !titleIsActivity) return false
  if (titleIsActivity) return true
  return section.semanticTypes.some(type => ACTIVITY_TYPES.has(type))
}

function hasActivityDescription(content: string | undefined, label: string, section: V4ReaderSectionLite): boolean {
  if (content === undefined) return !NON_ACTIVITY_SECTION_TITLE.test(label)
    && !section.semanticTypes.some(type => type === 'awards' || type === 'publications')
  const text = content.trim()
  if (!text) return false
  if (NON_ACTIVITY_SECTION_TITLE.test(label) && !ACTIVITY_SECTION_TITLE.test(label)) return false
  if (normalizeText(text) === normalizeText(label)) return false
  const hasActionLanguage = DESCRIPTION_VERB.test(text) || INDONESIAN_ACTION_WORD.test(text)
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length < 2) return false
  if (hasActionLanguage) return true
  if (words.length >= 5 && /\b(?:adalah|merupakan|berupa|is a|was a)\b/i.test(text)) return true
  if (/^\s*(?:[•●▪◦‣⁃*]|[-–—](?=\s)|\d{1,2}[.)](?=\s))/mu.test(text)) return true
  return words.length >= 12 && /[,;][\s\S]*[.!?](?:\s|$)/.test(text)
    && normalizeText(text) !== normalizeText(label)
}

export function stripLeadingEntryHeader(
  text: string,
  organization?: string | null,
  label?: string | null,
): string {
  let out = text.trim()
  for (const prefixSource of [organization, label]) {
    const cleanPrefix = prefixSource?.trim()
    if (!cleanPrefix || cleanPrefix.length < 2) continue
    const orgPattern = new RegExp(
      `^${escapeRegExp(cleanPrefix)}\\s*(?:[|\\-–·•:]\\s*(?:Magang|Internship|Intern|Full[- ]?time|Part[- ]?time|Contract|Freelance)?\\s*)?(?=[A-Z])`,
      'iu',
    )
    out = out.replace(orgPattern, '').trim()
  }
  return out
    .replace(/^(?:[^.\n|]{2,80}\s*\|\s*)?(?:Magang|Internship|Intern|Full[- ]?time|Part[- ]?time|Contract|Freelance)\s+(?=[A-Z])/u, '')
    .trim()
}

/** Bangun unit ARC setelah jenis section dan isi tiap entri diperiksa. */
export function buildArcEntryList(readerSections: V4ReaderSectionLite[]): V4ArcEntry[] {
  const list: V4ArcEntry[] = []
  for (const section of readerSections) {
    if (!isActivitySection(section)) {
      if (section.semanticTypes.includes('education') || /\b(?:pendidikan|education)\b/i.test(section.sourceTitle)) {
        const eduTexts = section.entries.length > 0
          ? section.entries.map(e => e.content ?? '')
          : [section.content ?? '']
        for (const text of eduTexts) {
          const match = text.match(THESIS_BLOCK_PATTERN)
          if (!match) continue
          const block = match[1].trim()
          const firstLine = block.split(/\r?\n/)[0]?.trim() ?? 'Thesis / Skripsi'
          const bodyLines = block.split(/\r?\n/).slice(1).join('\n').trim()
          if (!bodyLines) continue
          const source = splitArcSourceUnits(bodyLines)
          list.push({
            index: list.length,
            label: firstLine.slice(0, 240),
            sectionTitle: section.sourceTitle.slice(0, 180),
            format: source.format,
            units: source.units,
          })
          if (list.length >= 40) return list
        }
      }
      continue
    }
    const entries = section.entries.length > 0
      ? section.entries
      : section.content && hasActivityDescription(section.content, section.sourceTitle, section)
        ? [{ label: section.sourceTitle, content: section.content }]
        : []
    for (const entry of entries) {
      if (!entry.label.trim()) continue
      if (!hasActivityDescription(entry.content, entry.label, section)) continue
      const source = splitArcSourceUnits(entry.content)
      const cleanedUnits = source.units.map(u =>
        stripLeadingEntryHeader(u, 'organization' in entry ? entry.organization : null, entry.label),
      )
      list.push({
        index: list.length,
        label: entry.label.slice(0, 240),
        sectionTitle: section.sourceTitle.slice(0, 180),
        format: source.format,
        units: cleanedUnits,
        ...(source.intro ? { intro: source.intro } : {}),
      })
      if (list.length >= 40) return list
    }
  }
  return list
}

/** Baca section reader (judul, semanticTypes, konten, entri) dari checkpoint. */
export function readV4ReaderSections(pipelineState: unknown): V4ReaderSectionLite[] {
  const parsed = ReaderCheckpointSchema.safeParse(pipelineState)
  if (!parsed.success) return []
  return parsed.data.readerOutput.sections.map(section => ({
    sourceTitle: section.originalTitle,
    semanticTypes: section.semanticTypes,
    content: section.content,
    entries: section.entries.map(entry => ({
      label: entry.label,
      organization: entry.organization,
      dateRange: entry.dateRange,
      content: entry.content,
    })),
  }))
}
