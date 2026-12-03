import { requireUser } from '@/features/auth/server'
import { JobCataloguePage } from '@/features/jobs/components/JobCataloguePage'

export default async function DashboardJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireUser('/dashboard/lowongan')

  return (
    <JobCataloguePage
      presentation="dashboard"
      searchParams={searchParams}
      basePath="/dashboard/lowongan"
      analysisHref="/dashboard/analisis-baru"
      userId={user.id}
    />
  )
}
