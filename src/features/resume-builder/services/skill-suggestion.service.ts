import type { ResumeContent } from '../types'

export interface SkillSource {
  index: number
  label: string
  text: string
}

export interface SuggestedResumeSkill {
  skill: string
  sourceLabel: string
  evidence: string
}

interface ProposedSkill {
  skill: string
  sourceIndex: number
  quote: string
}

/** Batasi input model agar satu permintaan tetap ringan dan sumbernya jelas. */
export function collectSkillSources(content: ResumeContent): SkillSource[] {
  const entries = [
    ...content.experiences.map((item) => ({ label: `${item.role} di ${item.company}`.trim(), text: item.description })),
    ...content.projects.map((item) => ({ label: `Proyek ${item.name}`.trim(), text: item.description })),
    ...content.organizations.map((item) => ({ label: `${item.role} di ${item.organization}`.trim(), text: item.description })),
    ...content.education.map((item) => ({ label: `Pendidikan ${item.institution}`.trim(), text: item.description })),
  ]
  const sources: SkillSource[] = []
  let remaining = 12000
  for (const entry of entries) {
    if (sources.length >= 16 || remaining < 80) break
    const text = entry.text.trim().slice(0, Math.min(1200, remaining))
    if (text.length < 15) continue
    sources.push({ index: sources.length, label: entry.label || 'Pengalaman', text })
    remaining -= text.length
  }
  return sources
}

function normalized(value: string): string {
  return value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('id-ID')
}

const skillAliases: Record<string, string[]> = {
  analysis: ['analisis'],
  analytics: ['analisis'],
  assessment: ['asesmen', 'penilaian', 'evaluasi'],
  coordination: ['koordinasi'],
  data: ['data'],
  development: ['pengembangan', 'mengembangkan', 'membangun', 'menyusun', 'merancang'],
  governance: ['tata', 'kelola'],
  information: ['informasi'],
  it: ['ti'],
  leadership: ['memimpin', 'kepemimpinan'],
  management: ['manajemen', 'mengelola', 'pengelolaan'],
  monitoring: ['pemantauan', 'memantau'],
  performance: ['kinerja'],
  product: ['produk'],
  project: ['proyek'],
  research: ['riset', 'penelitian'],
  risk: ['risiko'],
  security: ['keamanan'],
  team: ['tim'],
}

export function parseSkillProposals(value: unknown): { suggestions: ProposedSkill[]; hadCandidates: boolean } | null {
  let candidate: unknown = value
  for (let depth = 0; depth < 3 && !Array.isArray(candidate); depth++) {
    if (!candidate || typeof candidate !== 'object') return null
    const record = candidate as Record<string, unknown>
    candidate = record.suggestions ?? record.skills ?? record.items ?? record.result ?? record.data
  }
  if (!Array.isArray(candidate)) return null
  const suggestions = candidate.flatMap((item): ProposedSkill[] => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return []
    const record = item as Record<string, unknown>
    const skill = record.skill ?? record.name ?? record.skillName
    const quote = record.quote ?? record.evidence ?? record.excerpt
    const index = record.sourceIndex ?? record.source_index ?? record.index
    const sourceIndex = typeof index === 'string' && /^\d+$/.test(index.trim()) ? Number(index.trim()) : index
    if (typeof skill !== 'string' || typeof quote !== 'string' || typeof sourceIndex !== 'number') return []
    const cleanSkill = skill.trim()
    const cleanQuote = quote.trim().slice(0, 240).trimEnd()
    if (cleanSkill.length < 2 || cleanSkill.length > 80 || cleanQuote.length < 8 || !Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex > 15) return []
    return [{ skill: cleanSkill, quote: cleanQuote, sourceIndex }]
  }).slice(0, 8)
  return { suggestions, hadCandidates: candidate.length > 0 }
}

function skillSupportedByQuote(skill: string, quote: string): boolean {
  const words = normalized(quote).match(/[\p{L}\p{N}]+/gu) ?? []
  const tokens = (normalized(skill).match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((token) => token.length > 2 && !['dan', 'and', 'the', 'untuk', 'with'].includes(token))
  return tokens.length > 0 && tokens.every((token) =>
    [token, ...(skillAliases[token] ?? [])].some((candidate) =>
      words.some((word) => word === candidate || (candidate.length >= 5 && word.endsWith(candidate))),
    ),
  )
}

/** Kutipan model harus benar-benar berasal dari entri yang dirujuk. */
export function groundedSkillSuggestions(
  proposals: ProposedSkill[],
  sources: SkillSource[],
  existingSkills: string[],
): SuggestedResumeSkill[] {
  const seen = new Set(existingSkills.map(normalized))
  const results: SuggestedResumeSkill[] = []
  for (const proposal of proposals) {
    const skill = proposal.skill.trim()
    const source = sources[proposal.sourceIndex]
    const quote = proposal.quote.trim()
    const key = normalized(skill)
    if (!source || !key || seen.has(key) || quote.length < 8 || !normalized(source.text).includes(normalized(quote)) || !skillSupportedByQuote(skill, quote)) continue
    seen.add(key)
    results.push({ skill, sourceLabel: source.label, evidence: quote })
    if (results.length >= 8) break
  }
  return results
}
