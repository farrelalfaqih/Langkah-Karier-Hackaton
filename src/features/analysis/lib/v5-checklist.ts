import { isV52AnalysisResult } from '../schemas/analysis-v5-2.schema'
import { buildV52ChecklistItems } from './v5-2/checklist'

export interface ResolvedV5ChecklistItem {
  itemKey: string
  label: string
  todoTitle: string
  done: boolean
  priorityTier: 'P0' | 'P1' | 'P2' | 'P3'
  effortLabel: string
  targetAnchor: string
  helper: string
}

export function resolveChecklistForAnalysisResult(
  result: unknown,
): { targetRole: string; items: ResolvedV5ChecklistItem[] } | null {
  if (isV52AnalysisResult(result)) {
    return {
      targetRole: result.candidateContext.targetRole,
      items: buildV52ChecklistItems(result),
    }
  }
  return null
}
