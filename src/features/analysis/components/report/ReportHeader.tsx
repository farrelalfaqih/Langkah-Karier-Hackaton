import { Layers3Icon } from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { CalendarIcon, BriefcaseIcon, SparklesIcon } from '@/components/ui/theme-icons'
import type { AnalysisRow } from '../../types/analysis.types'
import { DownloadAnalysisPdfButton } from './DownloadAnalysisPdfButton'
import { PrintAnalysisReportButton } from './PrintAnalysisReportButton'

interface ReportHeaderProps {
  row: Pick<AnalysisRow, 'id' | 'candidate_name' | 'target_role' | 'career_level' | 'created_at' | 'cv_filename' | 'rubric_version'>
  canDownload?: boolean
  pdfMode?: 'download' | 'print'
}

const CAREER_LABELS: Record<string, string> = {
  internship: 'Magang',
  fresh_graduate: 'Fresh Graduate',
  junior: 'Junior',
  mid_level: 'Mid-Level',
  senior: 'Senior',
}

export function ReportHeader({ row, canDownload = true, pdfMode = 'download' }: ReportHeaderProps) {
  const date = new Date(row.created_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })

  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-6 py-6 sm:px-8 print:border-neutral-300">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
            Laporan Analisis CV
          </p>
          <h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">
            {row.candidate_name ?? 'Kandidat'}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-neutral-600">
            <div className="flex items-center gap-1.5">
              <BriefcaseIcon className="h-3.5 w-3.5" />
              <span>{row.target_role}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Layers3Icon className="h-3.5 w-3.5" />
              <span>{CAREER_LABELS[row.career_level] ?? row.career_level}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>{date}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          <div className="flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
            <SparklesIcon className="h-3 w-3" />
            Analisis oleh Karsa.AI
          </div>
          {!row.rubric_version && (
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-500">
              Format lama
            </span>
          )}
          {canDownload && (pdfMode === 'print'
            ? <PrintAnalysisReportButton targetRole={row.target_role} />
            : <DownloadAnalysisPdfButton analysisId={row.id} targetRole={row.target_role} />)}
        </div>
      </div>
      {row.cv_filename && <p className="mt-3 text-xs text-neutral-400">File: {row.cv_filename}</p>}
    </div>
  )
}
