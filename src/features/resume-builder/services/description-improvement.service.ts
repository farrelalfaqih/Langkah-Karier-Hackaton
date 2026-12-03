import { createHash } from 'node:crypto'

import type { ResumeContent } from '../types'
import { ResumeDescriptionReviewSchema, type ResumeDescriptionSection, type ResumeDescriptionReview } from '../schemas/resume.schema'

export const DESCRIPTION_IMPROVEMENT_VERSION = 'description-improvement-v2-natural-writing'

export type DescriptionFormat = 'bullet' | 'paragraph'

/** Rapikan tanda baca khas output model tanpa mengubah fakta atau susunan poin CV. */
export function normalizeBuilderAiText(text: string): string {
  return text
    .replace(/^[ \t]*[—–][ \t]+/gm, '')
    .replace(/[ \t]+[—–][ \t]+([^—–\r\n]+?)[ \t]+[—–][ \t]+/g, ' ($1) ')
    .replace(/[ \t]+[—–][ \t]+(?=(?:untuk|agar|dengan|sebagai|to|for|using|with)\b)/giu, ' ')
    .replace(/[ \t]+[—–][ \t]+/g, ', ')
    .replace(/[—–]/g, '-')
    .replace(/[ \t]{2,}/g, ' ')
}

/** Rapikan hanya teks umpan balik AI; deskripsi revisi tidak boleh dipotong diam-diam. */
export function parseImprovementReview(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ResumeDescriptionReviewSchema.safeParse(value)
  }

  const source = value as Record<string, unknown>
  const shortText = (input: unknown, max: number) =>
    typeof input === 'string' ? normalizeBuilderAiText(input.trim()).slice(0, max).trimEnd() : input
  const shortList = (input: unknown, count: number, max: number) =>
    Array.isArray(input)
      ? input.slice(0, count).map((item) => shortText(item, max))
      : input

  return ResumeDescriptionReviewSchema.safeParse({
    ...source,
    qualitySummary: shortText(source.qualitySummary, 600),
    strengths: shortList(source.strengths, 5, 300),
    suggestions: shortList(source.suggestions, 6, 400),
    questions: shortList(source.questions, 5, 400),
    improvedDescription: typeof source.improvedDescription === 'string'
      ? normalizeBuilderAiText(source.improvedDescription)
      : source.improvedDescription,
  })
}

export function getImprovementFormat(content: ResumeContent, section: ResumeDescriptionSection, description: string): DescriptionFormat {
  if (section === 'experience') return content.experienceFormat
  if (section === 'organization') return content.organizationFormat
  if (section === 'project') return content.projectFormat
  return description.split(/\r?\n/).filter((line) => line.trim()).length > 1 ? 'bullet' : 'paragraph'
}

/** Input yang sama memakai hasil yang sama, termasuk setelah editor dibuka ulang. */
export function improvementRequestKey(input: {
  userId: string
  resumeId: string
  sectionType: ResumeDescriptionSection
  itemId: string
  itemFacts: unknown
  target: ResumeContent['target']
  language: ResumeContent['language']
  format: DescriptionFormat
  customInstruction: string
  model?: string
}): string {
  const bytes = createHash('sha256').update(JSON.stringify({ version: DESCRIPTION_IMPROVEMENT_VERSION, ...input })).digest()
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

function lines(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim().replace(/^[•●▪◦\-*–—]\s*/, '')).filter(Boolean)
}

const namedTools = [
  'Power BI', 'Power Platform', 'Excel', 'Python', 'React', 'Next.js', 'TypeScript',
  'JavaScript', 'Tableau', 'Salesforce', 'Figma', 'Docker', 'Kubernetes',
  'Gemini', 'ChatGPT', 'PostgreSQL', 'MySQL', 'GitHub', 'SAP', 'Oracle',
] as const

function facts(text: string): { numbers: string[]; acronyms: string[]; tools: string[] } {
  return {
    numbers: [...text.matchAll(/\d+(?:[.,]\d+)*(?:%|\/\d+)?/g)].map(([value]) => value).sort(),
    acronyms: [...text.matchAll(/\b[A-Z]{2,}(?:\/[A-Z]{2,})?\b/g)].map(([value]) => value).sort(),
    tools: namedTools.filter((name) => new RegExp(`(?:^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}])`, 'iu').test(text)).sort(),
  }
}

const outcomeClaims = [
  /\b(?:meningkatkan|kenaikan|improv\w*|increas\w*|boost\w*)\b/i,
  /\b(?:mempercepat|accelerat\w*|faster)\b/i,
  /\b(?:mengurangi|menurunkan|penurunan|reduc\w*|decreas\w*)\b/i,
  /\b(?:menghemat|sav(?:e|ed|ing))\b/i,
  /\b(?:berhasil|mencapai|achiev\w*)\b/i,
]
const deploymentClaim = /\b(?:diterapkan|dipakai|diimplementasikan|diadopsi|diluncurkan|implemented|deployed|adopted|launched)\b/i

/** Pemeriksaan kode untuk klaim keras; pengguna tetap meninjau makna akhir. */
export function validateImprovedDescription(original: string, proposed: string, format: DescriptionFormat): string[] {
  const source = lines(original)
  const revision = lines(proposed)
  const problems: string[] = []
  if (!revision.length) return ['Usulan revisi kosong.']
  if (format === 'bullet' && source.length !== revision.length) {
    problems.push('Jumlah poin berubah; satu poin asli harus tetap menjadi satu poin revisi.')
  }
  if (format === 'paragraph' && revision.length !== 1) {
    problems.push('Paragraf berubah menjadi daftar poin.')
  }
  if (proposed.length < original.trim().length * 0.5) {
    problems.push('Revisi terlalu singkat dan berisiko menghilangkan informasi penting.')
  }

  const pairs = format === 'bullet' && source.length === revision.length
    ? source.map((line, index) => [line, revision[index]] as const)
    : [[original, proposed] as const]
  pairs.forEach(([before, after], index) => {
    const previous = facts(before)
    const next = facts(after)
    const at = format === 'bullet' ? ` pada poin ${index + 1}` : ''
    if (JSON.stringify(previous.numbers) !== JSON.stringify(next.numbers)) problems.push(`Angka atau ukuran berubah${at}.`)
    if (JSON.stringify(previous.acronyms) !== JSON.stringify(next.acronyms)) problems.push(`Singkatan penting berubah${at}.`)
    if (JSON.stringify(previous.tools) !== JSON.stringify(next.tools)) problems.push(`Nama teknologi atau alat berubah${at}.`)
    if (outcomeClaims.some((claim) => !claim.test(before) && claim.test(after))) problems.push(`Klaim dampak baru muncul${at}.`)
    if (!deploymentClaim.test(before) && deploymentClaim.test(after)) problems.push(`Klaim penerapan baru muncul${at}.`)
  })
  return [...new Set(problems)]
}

export function validateImprovementReview(original: string, review: ResumeDescriptionReview, format: DescriptionFormat): string[] {
  return validateImprovedDescription(original, review.improvedDescription, format)
}
