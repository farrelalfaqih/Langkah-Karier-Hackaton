import type { CareerGuide, GuideSection } from '@/lib/content/career-guides'

export const BLOG_CATEGORIES = [
  'Tips CV',
  'Tips Karier',
  'Interview Kerja',
  'Fresh Graduate',
  'Lamaran Kerja',
  'Pengembangan Diri',
] as const

export const BLOG_TAG_SUGGESTIONS = [
  'CV ATS', 'Fresh Graduate', 'Magang', 'Interview', 'Psikotes', 'Karier', 'Recruiter', 'Portofolio',
] as const

export type PublicBlogArticle = CareerGuide & {
  id?: string
  coverImageUrl?: string | null
}

export function slugifyBlogTitle(value: string) {
  return value
    .toLocaleLowerCase('id-ID')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 180)
}

export function parseBlogContent(content: string): GuideSection[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const sections: GuideSection[] = []
  let current: GuideSection | null = null
  let paragraph: string[] = []

  function flushParagraph() {
    if (!current || paragraph.length === 0) return
    current.paragraphs.push(paragraph.join(' ').trim())
    paragraph = []
  }

  function ensureSection() {
    if (!current) {
      current = { heading: 'Pembahasan', paragraphs: [] }
      sections.push(current)
    }
    return current
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (line.startsWith('## ')) {
      flushParagraph()
      current = { heading: line.slice(3).trim(), paragraphs: [] }
      if (current.heading) sections.push(current)
      continue
    }
    if (!line) {
      flushParagraph()
      continue
    }
    if (line.startsWith('- ')) {
      flushParagraph()
      const section = ensureSection()
      section.bullets ??= []
      section.bullets.push(line.slice(2).trim())
      continue
    }
    ensureSection()
    paragraph.push(line)
  }
  flushParagraph()

  return sections.filter((section) =>
    section.heading && (section.paragraphs.length > 0 || Boolean(section.bullets?.length)),
  )
}

export function estimateBlogReadTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.ceil(words / 200))} menit baca`
}
