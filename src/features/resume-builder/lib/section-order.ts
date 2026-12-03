import { RESUME_SECTION_KEYS } from '../types'
import type { ResumeContent, ResumeSectionKey } from '../types'

const STANDARD_ORDER: ResumeSectionKey[] = [
  'summary', 'experience', 'education', 'skills', 'projects', 'organizations', 'certifications',
]

const EARLY_CAREER_ORDER: ResumeSectionKey[] = [
  'summary', 'education', 'skills', 'experience', 'projects', 'organizations', 'certifications',
]

export const RESUME_SECTION_NAMES: Record<ResumeSectionKey, string> = {
  summary: 'Profil singkat',
  experience: 'Pengalaman kerja dan magang',
  skills: 'Keahlian dan bahasa',
  projects: 'Proyek',
  organizations: 'Organisasi dan relawan',
  education: 'Pendidikan',
  certifications: 'Sertifikasi',
}

export function getResumeSectionOrder(content: Pick<ResumeContent, 'sectionOrder' | 'target'>): ResumeSectionKey[] {
  const earlyCareer = ['magang', 'fresh graduate'].includes(content.target.careerLevel.trim().toLowerCase())
  const defaultOrder = earlyCareer ? EARLY_CAREER_ORDER : STANDARD_ORDER
  const selected = content.sectionOrder?.filter((key) => RESUME_SECTION_KEYS.includes(key)) ?? []
  return [...new Set([...selected, ...defaultOrder])]
}

export function moveResumeSection(order: ResumeSectionKey[], key: ResumeSectionKey, direction: -1 | 1): ResumeSectionKey[] {
  const index = order.indexOf(key)
  const nextIndex = index + direction
  if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return order
  const next = [...order]
  ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
  return next
}
