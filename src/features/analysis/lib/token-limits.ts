import { AIError } from '../utils/errors'

type TokenLimitEnvironment = Readonly<Record<string, string | undefined>>

function configuredTokenLimit(
  env: TokenLimitEnvironment,
  name: string,
  fallback: number,
): number {
  const value = env[name]?.trim()
  if (!value) return fallback

  const limit = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(limit) || limit < 1 || limit > 128_000) {
    throw new AIError(`Konfigurasi ${name} harus bilangan bulat antara 1 dan 128000.`)
  }

  return limit
}

/** Batas ini hanya berlaku pada pipeline Analisis CV, bukan AI CV Builder. */
export function getCvAnalysisTokenLimits(env: TokenLimitEnvironment = process.env) {
  return {
    reading: configuredTokenLimit(env, 'AI_EXTRACTION_MAX_TOKENS', 10000),
    assessment: configuredTokenLimit(env, 'AI_ANALYSIS_MAX_TOKENS', 50000),
  }
}
