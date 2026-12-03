/**
 * Penentu versi rubrik untuk analisis CV baru (V5.2 Global Adaptif).
 */

export const RUBRIC_VERSION_V5_2 = 'v5.2'
export const V5_2_PROMPT_VERSION = 'v5.4-executive-6part-1.1'

export function isV52Enabled(): boolean {
  return true
}

export function resolveRubricVersionForUser(
  _input?: unknown,
  _env?: Record<string, string | undefined>,
): string {
  return RUBRIC_VERSION_V5_2
}

/** Model analisis yang akan dipakai — distempel saat create, bukan saat selesai. */
export function resolveAnalysisModelVersion(
  env: Record<string, string | undefined> = process.env,
): string {
  return (env.AI_ANALYSIS_MODEL ?? env.AI_MODEL ?? '').trim() || 'unknown'
}
