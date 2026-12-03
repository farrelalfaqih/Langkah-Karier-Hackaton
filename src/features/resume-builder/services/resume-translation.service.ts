import { z } from 'zod'

import { ResumeContentSchema } from '../schemas/resume.schema'
import type { ResumeContent, ResumeLanguage } from '../types'
import { normalizeBuilderAiText } from './description-improvement.service'

export const TranslateResumeSchema = z.object({
  resumeId: z.string().uuid('ID CV tidak valid.'),
  targetLanguage: z.enum(['id', 'en']),
  idempotencyKey: z.string().trim().min(8).max(120),
  content: ResumeContentSchema,
})

export const TranslatedResumeOutputSchema = z.object({
  targetRole: z.string().trim().max(160),
  summary: z.string().trim().max(3000),
  experiences: z.array(z.object({
    id: z.string().min(1).max(80),
    role: z.string().trim().max(160),
    description: z.string().trim().max(3000),
  })).max(20),
  education: z.array(z.object({
    id: z.string().min(1).max(80),
    degree: z.string().trim().max(120),
    field: z.string().trim().max(160),
    description: z.string().trim().max(2000),
  })).max(20),
  projects: z.array(z.object({
    id: z.string().min(1).max(80),
    name: z.string().trim().max(180),
    role: z.string().trim().max(160),
    description: z.string().trim().max(2000),
  })).max(20),
  organizations: z.array(z.object({
    id: z.string().min(1).max(80),
    role: z.string().trim().max(160),
    description: z.string().trim().max(2000),
  })).max(30),
  languages: z.array(z.string().trim().max(80)).max(20),
})

export type TranslatedResumeOutput = z.infer<typeof TranslatedResumeOutputSchema>

export const TranslatedResumeJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['targetRole', 'summary', 'experiences', 'education', 'projects', 'organizations', 'languages'],
  properties: {
    targetRole: { type: 'string' },
    summary: { type: 'string' },
    experiences: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'role', 'description'],
        properties: {
          id: { type: 'string' },
          role: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    education: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'degree', 'field', 'description'],
        properties: {
          id: { type: 'string' },
          degree: { type: 'string' },
          field: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    projects: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'name', 'role', 'description'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    organizations: {
      type: 'array',
      maxItems: 30,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'role', 'description'],
        properties: {
          id: { type: 'string' },
          role: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    languages: {
      type: 'array',
      maxItems: 20,
      items: { type: 'string' },
    },
  },
} as const

export function hasTranslatableContent(content: ResumeContent): boolean {
  if (content.summary.trim().length > 0) return true
  if (content.target.role.trim().length > 0) return true
  if (content.languages.some((item) => item.trim().length > 0)) return true
  if (content.experiences.some((item) => item.role.trim().length > 0 || item.description.trim().length > 0)) return true
  if (content.education.some((item) => item.degree.trim().length > 0 || item.field.trim().length > 0 || item.description.trim().length > 0)) return true
  if (content.projects.some((item) => item.name.trim().length > 0 || item.role.trim().length > 0 || item.description.trim().length > 0)) return true
  if (content.organizations.some((item) => item.role.trim().length > 0 || item.description.trim().length > 0)) return true
  return false
}

export function buildTranslationPayload(content: ResumeContent) {
  return {
    sourceLanguage: content.language,
    targetRole: content.target.role,
    summary: content.summary,
    experiences: content.experiences.map((item) => ({
      id: item.id,
      role: item.role,
      description: item.description,
    })),
    education: content.education.map((item) => ({
      id: item.id,
      degree: item.degree,
      field: item.field,
      description: item.description,
    })),
    projects: content.projects.map((item) => ({
      id: item.id,
      name: item.name,
      role: item.role,
      description: item.description,
    })),
    organizations: content.organizations.map((item) => ({
      id: item.id,
      role: item.role,
      description: item.description,
    })),
    languages: content.languages,
  }
}

function cleanTranslatedText(translated: string | undefined, fallback: string, maxLength: number): string {
  if (!fallback.trim()) return ''
  const cleaned = typeof translated === 'string' ? normalizeBuilderAiText(translated).trim() : ''
  return (cleaned || fallback).slice(0, maxLength)
}

export function applyTranslatedResume(
  original: ResumeContent,
  translated: TranslatedResumeOutput,
  targetLanguage: ResumeLanguage,
): ResumeContent {
  const experienceMap = new Map(translated.experiences.map((item) => [item.id, item]))
  const educationMap = new Map(translated.education.map((item) => [item.id, item]))
  const projectMap = new Map(translated.projects.map((item) => [item.id, item]))
  const organizationMap = new Map(translated.organizations.map((item) => [item.id, item]))

  return {
    ...original,
    language: targetLanguage,
    target: {
      ...original.target,
      role: cleanTranslatedText(translated.targetRole, original.target.role, 160),
    },
    summary: cleanTranslatedText(translated.summary, original.summary, 3000),
    experiences: original.experiences.map((item) => {
      const next = experienceMap.get(item.id)
      if (!next) return item
      return {
        ...item,
        role: cleanTranslatedText(next.role, item.role, 160),
        description: cleanTranslatedText(next.description, item.description, 3000),
      }
    }),
    education: original.education.map((item) => {
      const next = educationMap.get(item.id)
      if (!next) return item
      return {
        ...item,
        degree: cleanTranslatedText(next.degree, item.degree, 120),
        field: cleanTranslatedText(next.field, item.field, 160),
        description: cleanTranslatedText(next.description, item.description, 2000),
      }
    }),
    projects: original.projects.map((item) => {
      const next = projectMap.get(item.id)
      if (!next) return item
      return {
        ...item,
        name: cleanTranslatedText(next.name, item.name, 180),
        role: cleanTranslatedText(next.role, item.role, 160),
        description: cleanTranslatedText(next.description, item.description, 2000),
      }
    }),
    organizations: original.organizations.map((item) => {
      const next = organizationMap.get(item.id)
      if (!next) return item
      return {
        ...item,
        role: cleanTranslatedText(next.role, item.role, 160),
        description: cleanTranslatedText(next.description, item.description, 2000),
      }
    }),
    languages: original.languages.length > 0 && translated.languages.length === original.languages.length
      ? translated.languages.map((item, idx) => cleanTranslatedText(item, original.languages[idx] ?? '', 80))
      : original.languages,
  }
}

export function buildTranslatedDraftTitle(currentTitle: string, targetLanguage: ResumeLanguage): string {
  const suffix = targetLanguage === 'en' ? '(EN)' : '(ID)'
  const trimmed = (currentTitle.trim() || 'CV Baru').replace(/\s*\((?:EN|ID)\)\s*$/i, '').trim()
  return `${trimmed} ${suffix}`.slice(0, 160)
}
