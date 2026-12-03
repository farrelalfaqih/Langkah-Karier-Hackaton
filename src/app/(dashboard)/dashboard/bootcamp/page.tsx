import { requireUser } from '@/features/auth/server'
import { TrainingCataloguePage } from '@/features/training/components/TrainingCataloguePage'

export const dynamic = 'force-dynamic'

export default async function DashboardBootcampPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireUser('/dashboard/bootcamp')

  return <TrainingCataloguePage searchParams={searchParams} basePath="/dashboard/bootcamp" />
}
