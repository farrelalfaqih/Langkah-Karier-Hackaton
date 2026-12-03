import type { Metadata } from 'next'

import { getCurrentUser } from '@/features/auth/server'
import { JobDetailPage } from '@/features/jobs/components/JobDetailPage'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ jobId: string }>
}): Promise<Metadata> {
  const { jobId } = await params

  return {
    title: 'Detail Lowongan Kerja | Langkah Karier',
    description:
      'Lihat deskripsi, lokasi, tipe pekerjaan, serta tautan resmi untuk melamar lowongan kerja.',
    alternates: { canonical: `/lowongan/${jobId}` },
    robots: { index: true, follow: true },
  }
}

export default async function PublicJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>
}) {
  const user = await getCurrentUser()

  return (
    <div className="bg-[color:var(--hx-f4f8ff)] px-4 py-8 sm:px-6 lg:px-10">
      <JobDetailPage
        jobId={(await params).jobId}
        backHref="/lowongan"
        userId={user?.id}
      />
    </div>
  )
}
