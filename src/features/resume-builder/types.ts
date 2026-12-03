export const RESUME_TEMPLATE_KEYS = [
  'professional',
  'modern',
  'minimalist',
  'creative',
] as const

export type ResumeTemplateKey = (typeof RESUME_TEMPLATE_KEYS)[number]

export const RESUME_DATE_FORMATS = [
  'month-year-long',
  'month-year-short',
  'month-year-numeric',
] as const

export type ResumeDateFormat = (typeof RESUME_DATE_FORMATS)[number]

export const RESUME_EXPERIENCE_TYPES = [
  'Pekerjaan Tetap',
  'Kontrak',
  'Magang',
  'PKL',
  'Freelance',
  'Lainnya',
] as const

export type ResumeExperienceType = (typeof RESUME_EXPERIENCE_TYPES)[number]

export interface ResumeExperience {
  id: string
  company: string
  role: string
  location: string
  experienceType?: string
  startDate: string
  endDate: string
  current: boolean
  description: string
}

export interface ResumeOrganization {
  id: string
  organization: string
  role: string
  startDate: string
  endDate: string
  current: boolean
  description: string
}

export interface ResumeEducation {
  id: string
  institution: string
  degree: string
  field: string
  startYear: string
  endYear: string
  description: string
}

export interface ResumeProject {
  id: string
  name: string
  role: string
  link: string
  description: string
}

export interface ResumeCertification {
  id: string
  name: string
  issuer: string
  year: string
}

export type ResumeLanguage = 'id' | 'en'

export const RESUME_SECTION_KEYS = [
  'summary',
  'experience',
  'skills',
  'projects',
  'organizations',
  'education',
  'certifications',
] as const

export type ResumeSectionKey = (typeof RESUME_SECTION_KEYS)[number]

/** Tipe deskripsi pada kartu isian: bullet point (per baris) atau paragraf bebas. */
export type ResumeDescriptionFormat = 'bullet' | 'paragraph'

export interface ResumeContent {
  schemaVersion: 1
  dateFormat: ResumeDateFormat
  language: ResumeLanguage
  experienceFormat: ResumeDescriptionFormat
  organizationFormat: ResumeDescriptionFormat
  projectFormat: ResumeDescriptionFormat
  sectionOrder?: ResumeSectionKey[]
  target: {
    role: string
    careerLevel: string
    jobDescription: string
  }
  personal: {
    fullName: string
    email: string
    phone: string
    location: string
    linkedin: string
    github: string
    website: string
  }
  summary: string
  experiences: ResumeExperience[]
  education: ResumeEducation[]
  skills: string[]
  languages: string[]
  projects: ResumeProject[]
  certifications: ResumeCertification[]
  organizations: ResumeOrganization[]
  links: string[]
}

export interface ResumeListItem {
  id: string
  title: string
  templateKey: ResumeTemplateKey
  updatedAt: string
  targetRole: string
  completion: number
  content: ResumeContent
}

