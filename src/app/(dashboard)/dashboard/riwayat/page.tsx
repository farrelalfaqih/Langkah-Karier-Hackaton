import { HistoryDashboard } from '@/components/dashboard/HistoryDashboard'
import { listAnalysisHistory } from '@/features/analysis/services/analysis-history.service'
import { getAnalysisCreditsPerReport } from '@/features/wallet/lib/config'
import { recoverStaleAnalysesForUser } from '@/features/analysis/services/stale-analysis.service'
import { requireUser } from '@/features/auth/server'

export default async function HistoryPage() {
  const user = await requireUser('/dashboard/riwayat')
  await recoverStaleAnalysesForUser(user.id)

  const items = await listAnalysisHistory(user.id)

  return <HistoryDashboard items={items} creditsPerReport={getAnalysisCreditsPerReport()} />
}
