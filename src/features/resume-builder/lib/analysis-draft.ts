import { randomUUID } from 'node:crypto'

import { z } from 'zod'

import type { ResumeContent } from '../types'

const INDONESIAN_MARKERS = [
  'dan', 'yang', 'di', 'dengan', 'untuk', 'saya', 'telah', 'dari', 'adalah',
  'pada', 'sebagai', 'pengalaman', 'pendidikan', 'keahlian', 'bahasa',
  'magang', 'perusahaan', 'kemampuan', 'bertanggung', 'mengelola',
]

const ENGLISH_MARKERS = [
  'and', 'the', 'of', 'in', 'with', 'for', 'have', 'from', 'as', 'was',
  'experience', 'education', 'skills', 'internship', 'managed', 'responsible',
  'developed', 'university', 'bachelor',
]

function countMarkers(text: string, markers: string[]) {
  const words = new Set(text.toLowerCase().match(/[a-z]+/g) ?? [])
  return markers.filter((marker) => words.has(marker)).length
}

export function detectCvLanguage(cvText: string): 'id' | 'en' {
  const indonesian = countMarkers(cvText, INDONESIAN_MARKERS)
  const english = countMarkers(cvText, ENGLISH_MARKERS)
  if (english > indonesian) return 'en'
  return 'id'
}

// AI kadang mengirim angka/null untuk field teks. Schema hanya memastikan
// bentuk umum; panjang dan kebersihan nilai diurus normalizeAnalysisDraft.
const looseText = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => (value == null ? '' : String(value).trim()))
const optionalText = looseText
const optionalShortText = looseText

const looseBoolean = z
  .union([z.boolean(), z.string(), z.number(), z.null()])
  .optional()
  .transform((value) => value === true || value === 'true' || value === 1)

const looseStringArray = (max: number) =>
  z
    .array(
      z.union([z.string(), z.number(), z.null()]).transform((value) =>
        value == null ? '' : String(value).trim(),
      ),
    )
    .max(max)
    .nullish()
    .catch([])

const draftExperienceSchema = z.object({
  role: optionalShortText,
  company: optionalShortText,
  location: optionalShortText,
  experienceType: optionalShortText,
  startDate: optionalShortText,
  endDate: optionalShortText,
  current: looseBoolean,
  description: optionalText,
})

const draftEducationSchema = z.object({
  institution: optionalShortText,
  degree: optionalShortText,
  field: optionalShortText,
  startYear: optionalShortText,
  endYear: optionalShortText,
  description: optionalText,
})

const draftOrganizationSchema = z.object({
  organization: optionalShortText,
  role: optionalShortText,
  startDate: optionalShortText,
  endDate: optionalShortText,
  current: looseBoolean,
  description: optionalText,
})

const draftProjectSchema = z.object({
  name: optionalShortText,
  role: optionalShortText,
  link: optionalShortText,
  description: optionalText,
})

const draftCertificationSchema = z.object({
  name: optionalShortText,
  issuer: optionalShortText,
  year: optionalShortText,
})

export const AnalysisDraftAiSchema = z.object({
  target: z
    .object({
      role: optionalShortText,
      careerLevel: optionalShortText,
      jobDescription: optionalText,
    })
    .optional()
    .nullable(),
  personal: z
    .object({
      fullName: optionalShortText,
      email: optionalShortText,
      phone: optionalShortText,
      location: optionalShortText,
      linkedin: optionalShortText,
      github: optionalShortText,
      website: optionalShortText,
    })
    .optional()
    .nullable(),
  summary: optionalText,
  experiences: z.array(draftExperienceSchema).max(20).optional().nullable(),
  education: z.array(draftEducationSchema).max(12).optional().nullable(),
  skills: looseStringArray(60),
  languages: looseStringArray(20),
  organizations: z.array(draftOrganizationSchema).max(12).optional().nullable(),
  projects: z.array(draftProjectSchema).max(12).optional().nullable(),
  certifications: z.array(draftCertificationSchema).max(12).optional().nullable(),
  links: looseStringArray(10),
})

export type AnalysisDraftAiOutput = z.infer<typeof AnalysisDraftAiSchema>

export const AnalysisDraftJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'experiences', 'education', 'skills'],
  properties: {
    target: {
      type: 'object',
      additionalProperties: false,
      properties: {
        role: { type: 'string' },
        careerLevel: { type: 'string' },
        jobDescription: { type: 'string' },
      },
    },
    personal: {
      type: 'object',
      additionalProperties: false,
      properties: {
        fullName: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        location: { type: 'string' },
        linkedin: { type: 'string' },
        github: { type: 'string' },
        website: { type: 'string' },
      },
    },
    summary: { type: 'string' },
    experiences: {
      type: 'array',
      maxItems: 10,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['role', 'company', 'description'],
        properties: {
          role: { type: 'string' },
          company: { type: 'string' },
          location: { type: 'string' },
          experienceType: { type: 'string' },
          startDate: { type: 'string' },
          endDate: { type: 'string' },
          current: { type: 'boolean' },
          description: { type: 'string' },
        },
      },
    },
    education: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['institution', 'degree'],
        properties: {
          institution: { type: 'string' },
          degree: { type: 'string' },
          field: { type: 'string' },
          startYear: { type: 'string' },
          endYear: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    skills: { type: 'array', items: { type: 'string' }, maxItems: 30 },
    languages: { type: 'array', items: { type: 'string' }, maxItems: 10 },
    organizations: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          organization: { type: 'string' },
          role: { type: 'string' },
          startDate: { type: 'string' },
          endDate: { type: 'string' },
          current: { type: 'boolean' },
          description: { type: 'string' },
        },
      },
    },
    projects: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          role: { type: 'string' },
          link: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    certifications: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string' },
          issuer: { type: 'string' },
          year: { type: 'string' },
        },
      },
    },
    links: { type: 'array', items: { type: 'string' }, maxItems: 6 },
  },
} as const

function text(value: string | null | undefined, max: number) {
  const trimmed = value?.trim() ?? ''
  return trimmed.slice(0, max)
}

function isOngoing(endDate: string | null | undefined, current?: boolean | null) {
  if (current === true) return true
  const normalized = endDate?.trim().toLowerCase() ?? ''
  return normalized.length === 0 || /sekarang|present|current|now/.test(normalized)
}

export function normalizeAnalysisDraft(
  draft: AnalysisDraftAiOutput,
  base: ResumeContent,
): ResumeContent {
  const experiences = (draft.experiences ?? [])
    .filter((item) => (item.role ?? item.company ?? item.description)?.trim())
    .slice(0, 10)
    .map((item) => ({
      id: randomUUID(),
      role: text(item.role, 160),
      company: text(item.company, 160),
      location: text(item.location, 160),
      experienceType: text(item.experienceType, 80) || 'Lainnya',
      startDate: text(item.startDate, 30),
      endDate: text(item.endDate, 30),
      current: isOngoing(item.endDate, item.current),
      description: text(item.description, 3000),
    }))

  const education = (draft.education ?? [])
    .filter((item) => (item.institution ?? item.degree)?.trim())
    .slice(0, 8)
    .map((item) => ({
      id: randomUUID(),
      institution: text(item.institution, 180),
      degree: text(item.degree, 120),
      field: text(item.field, 160),
      startYear: text(item.startYear, 12),
      endYear: text(item.endYear, 12),
      description: text(item.description, 2000),
    }))

  const organizations = (draft.organizations ?? [])
    .filter((item) => (item.organization ?? item.role)?.trim())
    .slice(0, 8)
    .map((item) => ({
      id: randomUUID(),
      organization: text(item.organization, 180),
      role: text(item.role, 160),
      startDate: text(item.startDate, 30),
      endDate: text(item.endDate, 30),
      current: isOngoing(item.endDate, item.current),
      description: text(item.description, 2000),
    }))

  const projects = (draft.projects ?? [])
    .filter((item) => (item.name ?? item.description)?.trim())
    .slice(0, 8)
    .map((item) => ({
      id: randomUUID(),
      name: text(item.name, 180),
      role: text(item.role, 160),
      link: text(item.link, 500),
      description: text(item.description, 2000),
    }))

  const certifications = (draft.certifications ?? [])
    .filter((item) => item.name?.trim())
    .slice(0, 8)
    .map((item) => ({
      id: randomUUID(),
      name: text(item.name, 180),
      issuer: text(item.issuer, 180),
      year: text(item.year, 12),
    }))

  const personal = draft.personal

  return {
    ...base,
    personal: {
      fullName: text(personal?.fullName, 120) || base.personal.fullName,
      email: text(personal?.email, 160) || base.personal.email,
      phone: text(personal?.phone, 40) || base.personal.phone,
      location: text(personal?.location, 120) || base.personal.location,
      linkedin: text(personal?.linkedin, 200) || base.personal.linkedin,
      github: text(personal?.github, 200) || base.personal.github,
      website: text(personal?.website, 300) || base.personal.website,
    },
    summary: text(draft.summary, 1200) || base.summary,
    experiences,
    education,
    skills: (draft.skills ?? []).map((item) => text(item, 80)).filter(Boolean).slice(0, 30),
    languages: (draft.languages ?? []).map((item) => text(item, 60)).filter(Boolean).slice(0, 10),
    organizations,
    projects,
    certifications,
    links: (draft.links ?? []).map((item) => text(item, 500)).filter(Boolean).slice(0, 6),
  }
}
