import { isV52AnalysisResult } from '../schemas/analysis-v5-2.schema'
import { generateV52CompactPdf } from '../services/analysis-v5-2-pdf.service'

export interface DownloadableAnalysis {
  id: string
  userId: string
  status: string
  deletedAt: Date | null
  candidateName: string | null
  targetRole: string
  result: unknown
}

interface Dependencies {
  getAnalysis: (id: string, userId: string) => Promise<DownloadableAnalysis | null | undefined>
  getUser: () => Promise<{ id: string } | null>
  now?: () => number
}

const RATE_LIMIT = new Map<string, { start: number; count: number }>()
const error = (status: number, message: string, retryAfter?: number) =>
  Response.json({ error: message }, { status, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : undefined })

export function analysisPdfFilename(candidateName: string | null, _analysisId: string, now: Date = new Date()): string {
  const cleanName = (candidateName || 'Kandidat')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'Kandidat'
  const dateStr = now.toISOString().slice(0, 10)
  return `Laporan_Analisis_CV_${cleanName}_${dateStr}.pdf`
}

export function createAnalysisPdfDownload(deps: Dependencies) {
  return async function GET(
    _request: Request,
    context: { params: Promise<{ analysisId: string }> },
  ): Promise<Response> {
    const { analysisId } = await context.params
    if (!/^[0-9a-f-]{36}$/i.test(analysisId)) return error(400, 'ID analisis tidak valid.')
    const user = await deps.getUser()
    if (!user) return error(401, 'Silakan masuk terlebih dahulu.')
    const analysis = await deps.getAnalysis(analysisId, user.id)
    if (!analysis || analysis.deletedAt || analysis.userId !== user.id) return error(404, 'Analisis tidak ditemukan.')
    if (analysis.status !== 'completed' || !analysis.result) return error(409, 'Laporan belum selesai.')
    if (!isV52AnalysisResult(analysis.result)) {
      return error(410, 'Format laporan lama tidak lagi didukung untuk unduhan PDF.')
    }

    const now = (deps.now ?? Date.now)()
    const usage = RATE_LIMIT.get(user.id)
    if (!usage || now - usage.start >= 60_000) {
      RATE_LIMIT.set(user.id, { start: now, count: 1 })
    } else if (usage.count >= 5) {
      return error(429, 'Terlalu banyak unduhan. Tunggu sebentar lalu coba lagi.', Math.max(1, Math.ceil((60_000 - (now - usage.start)) / 1000)))
    } else {
      usage.count++
    }

    try {
      const pdf = await generateV52CompactPdf({
        result: analysis.result,
        candidateName: analysis.candidateName,
        targetRole: analysis.targetRole,
      })
      return new Response(new Uint8Array(pdf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${analysisPdfFilename(analysis.candidateName, analysis.id)}"`,
          'Cache-Control': 'private, no-store',
        },
      })
    } catch {
      return error(500, 'Gagal membuat file PDF laporan.')
    }
  }
}
