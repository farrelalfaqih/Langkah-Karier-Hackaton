import { optionalModel, optionalProvider, parsePositiveIntEnv } from '@/lib/ai'

export const COURSE_RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000

const DEFAULT_AI_COURSE_MAX_TOKENS = 12_000
const DEFAULT_AI_COURSE_DAILY_LIMIT = 160

export function getAiCourseMaxTokens(): number {
  return parsePositiveIntEnv('AI_COURSE_MAX_TOKENS', DEFAULT_AI_COURSE_MAX_TOKENS, {
    min: 1000,
    max: 64_000,
  })
}

export function getAiCourseDailyLimit(): number {
  return parsePositiveIntEnv('AI_COURSE_DAILY_LIMIT', DEFAULT_AI_COURSE_DAILY_LIMIT, {
    min: 1,
    max: 1000,
  })
}

export function resolveCourseStageTarget(stage: 'outline' | 'content'): {
  provider: string | undefined
  model: string | undefined
  modelLabel: string
} {
  const provider = optionalProvider(stage === 'outline' ? 'AI_COURSE_OUTLINE_PROVIDER' : 'AI_COURSE_CONTENT_PROVIDER')
    ?? process.env.AI_PROVIDER?.trim()
    ?? undefined

  const model = optionalModel(stage === 'outline' ? 'AI_COURSE_OUTLINE_MODEL' : 'AI_COURSE_CONTENT_MODEL')
    ?? process.env.AI_MODEL?.trim()
    ?? undefined

  return {
    provider,
    model,
    modelLabel: model || provider || 'default',
  }
}

export function resolveCourseResponseMode(provider?: string): 'json_schema' | 'json_object' {
  const active = (provider?.trim() || process.env.AI_PROVIDER?.trim() || '').toLowerCase()
  if (active === 'sumopod' || active === 'openai' || active === 'groq' || active === 'gemini') {
    return 'json_schema'
  }
  return 'json_object'
}
