import type { AITaskName } from './types'

export type OptionalAiModelEnvName =
  | 'AI_EXTRACTION_MODEL'
  | 'AI_ANALYSIS_MODEL'
  | 'AI_COURSE_OUTLINE_MODEL'
  | 'AI_COURSE_CONTENT_MODEL'
  | 'RESUME_BUILDER_AI_MODEL'

export type OptionalAiProviderEnvName =
  | 'AI_EXTRACTION_PROVIDER'
  | 'AI_ANALYSIS_PROVIDER'
  | 'AI_COURSE_OUTLINE_PROVIDER'
  | 'AI_COURSE_CONTENT_PROVIDER'

export function optionalModel(name: OptionalAiModelEnvName): string | undefined {
  return process.env[name]?.trim() || undefined
}

export function optionalProvider(name: OptionalAiProviderEnvName): string | undefined {
  return process.env[name]?.trim() || undefined
}

export function parsePositiveIntEnv(
  name: string,
  fallback: number,
  options: { min: number; max: number },
): number {
  const raw = process.env[name]?.trim()
  if (!raw) return fallback

  const parsed = Number.parseInt(raw, 10)
  if (!Number.isInteger(parsed) || String(parsed) !== raw || parsed < options.min || parsed > options.max) {
    return fallback
  }

  return parsed
}

export function supportsDirectPdfModel(model: string): boolean {
  const normalized = model.toLowerCase()
  const extraModels = process.env.AI_DIRECT_PDF_MODELS?.split(',')
    .map((m) => m.trim().toLowerCase())
    .filter(Boolean) ?? []

  return normalized.includes('glm-') || extraModels.some((entry) => normalized.includes(entry))
}

export function isSumoPodEndpoint(baseURL?: string): boolean {
  const resolved = (baseURL ?? process.env.AI_BASE_URL ?? process.env.SUMOPOD_BASE_URL ?? 'https://ai.sumopod.com/v1').toLowerCase()
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase()
  return provider === 'sumopod' || resolved.includes('sumopod')
}

export function resolveTaskModel(task: AITaskName): string | undefined {
  const fallbackModel = process.env.AI_MODEL?.trim() || undefined

  if (task === 'cv_reader') {
    return optionalModel('AI_EXTRACTION_MODEL') ?? fallbackModel
  }

  if (task === 'cv_analysis') {
    return optionalModel('AI_ANALYSIS_MODEL') ?? fallbackModel
  }

  // resume_builder
  const resumeModel = optionalModel('RESUME_BUILDER_AI_MODEL')
  if (resumeModel) return resumeModel
  if (isSumoPodEndpoint()) return 'deepseek-v4.1-flash:fast'
  return fallbackModel
}
