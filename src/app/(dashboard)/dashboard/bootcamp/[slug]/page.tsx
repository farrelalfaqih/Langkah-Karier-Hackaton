import { notFound } from 'next/navigation'

import { requireUser } from '@/features/auth/server'
import { TrainingDetailPage } from '@/features/training/components/TrainingDetailPage'
import { getPublishedTrainingProgram } from '@/features/training/service'

export const dynamic = 'force-dynamic'

export default async function DashboardBootcampDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  await requireUser(`/dashboard/bootcamp/${slug}`)
  const program = await getPublishedTrainingProgram(slug)
  if (!program) notFound()

  return <TrainingDetailPage program={program} authenticated basePath="/dashboard/bootcamp" />
}
