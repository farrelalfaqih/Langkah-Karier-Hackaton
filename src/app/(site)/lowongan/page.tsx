import type { Metadata } from 'next'

import { getCurrentUser } from '@/features/auth/server'
import { JobCataloguePage } from '@/features/jobs/components/JobCataloguePage'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Lowongan Kerja Terbaru Indonesia | Langkah Karier',
  description:
    'Cari lowongan kerja terbaru dari berbagai sumber tepercaya. Filter berdasarkan posisi, lokasi, kategori, dan tipe pekerjaan tanpa perlu login.',
  alternates: { canonical: '/lowongan' },
  keywords: [
    'lowongan kerja',
    'lowongan kerja terbaru',
    'cari kerja Indonesia',
    'lowongan magang',
  ],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Lowongan Kerja Terbaru Indonesia | Langkah Karier',
    description:
      'Temukan lowongan kerja terbaru dan kunjungi situs sumber untuk melamar.',
    url: '/lowongan',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

export default async function PublicJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await getCurrentUser()

  return (
    <div className="bg-page py-8">
      <JobCataloguePage
        presentation="public"
        searchParams={searchParams}
        basePath="/lowongan"
        analysisHref={user ? '/dashboard/analisis-baru' : '/analisis-cv'}
        userId={user?.id}
      />
    </div>
  )
}
