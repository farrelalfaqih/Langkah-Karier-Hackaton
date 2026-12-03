import { GlobalCvAnalysisV52Schema, isV52AnalysisResult } from '../schemas/analysis-v5-2.schema'
import type { AnalysisResult } from '../types/analysis.types'
import { AIError } from './errors'

export function mapStoredAnalysisResult(raw: unknown): AnalysisResult {
  if (isV52AnalysisResult(raw)) {
    const parsed = GlobalCvAnalysisV52Schema.safeParse(raw)
    if (parsed.success) return parsed.data
  }
  throw new AIError('Format hasil analisis tidak dikenali atau sudah kedaluwarsa.')
}

export function getAnalysisScore(_result: AnalysisResult | null | undefined): number | null {
  return null
}
