import { requireUser } from '@/features/auth/server'
import { JobDetailPage } from '@/features/jobs/components/JobDetailPage'

export default async function DashboardJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>
}) {
  const user = await requireUser('/dashboard/lowongan')

  return (
    <JobDetailPage
      jobId={(await params).jobId}
      backHref="/dashboard/lowongan"
      userId={user.id}
    />
  )
}
