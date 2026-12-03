import type { AnalysisResult, AnalysisRow } from '../../types/analysis.types'
import { isV52AnalysisResult } from '../../schemas/analysis-v5-2.schema'
import { AnalysisReportV52 } from './v5-2/AnalysisReportV52'
import { AnalysisReportPrintBoundary } from './AnalysisReportPrintBoundary'
import { ReportHeader } from './ReportHeader'

interface AnalysisReportProps {
  row: AnalysisRow
  result: AnalysisResult
  canDownload?: boolean
  interactiveTodos?: boolean
}

export function AnalysisReport({
  row,
  result,
  canDownload = true,
  interactiveTodos = true,
}: AnalysisReportProps) {
  if (!isV52AnalysisResult(result)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Format laporan analisis lama tidak lagi didukung. Silakan buat analisis CV baru.
      </div>
    )
  }

  return (
    <AnalysisReportPrintBoundary candidateName={row.candidate_name}>
      <ReportHeader row={row} canDownload={canDownload && row.status === 'completed'} />
      <AnalysisReportV52
        result={result}
        analysisId={row.id}
        interactiveTodos={interactiveTodos}
      />
    </AnalysisReportPrintBoundary>
  )
}
