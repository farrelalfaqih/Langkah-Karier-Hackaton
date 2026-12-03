'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import Image from 'next/image'
import { bindAnalysisReportPrinting } from '../../lib/report-print'

export function AnalysisReportPrintBoundary({ children, candidateName }: { children: ReactNode; candidateName: string | null }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!root.current) return
    return bindAnalysisReportPrinting(root.current, window, document, `Hasil Analisis CV - ${candidateName || 'Kandidat'} - Langkah Karier`)
  }, [candidateName])

  return (
    <div ref={root} data-analysis-report className="space-y-6">
      <div className="analysis-report-print-brand hidden items-center justify-between border-b border-slate-200 pb-3 print:flex">
        <Image src="/images/brand/logo-langkah-karier.svg" alt="Langkah Karier" width={128} height={46} unoptimized />
        <span className="text-xs font-semibold text-slate-500">Laporan Analisis CV</span>
      </div>
      {children}
      <p className="analysis-report-print-footer hidden border-t border-slate-200 pt-3 text-xs leading-5 text-slate-500 print:block">
        Penilaian berdasarkan informasi CV dan konteks posisi yang diberikan, bukan jaminan lolos seleksi. Verifikasi setiap contoh revisi sebelum digunakan.
      </p>
    </div>
  )
}
