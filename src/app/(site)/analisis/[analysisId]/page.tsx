import { redirect } from 'next/navigation'
export default async function LegacyAnalysisResultPage({ params }: { params: Promise<{ analysisId: string }> }) {
  const { analysisId } = await params
  redirect(`/dashboard/analisis/${analysisId}`)
}
