import type { Metadata } from 'next'

import { TrainingCataloguePage } from '@/features/training/components/TrainingCataloguePage'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Bootcamp & Pelatihan Karier | Langkah Karier',
  description: 'Temukan bootcamp dan pelatihan online, offline, atau hybrid untuk meningkatkan skill dan kesiapan karier.',
  alternates: { canonical: '/bootcamp' },
  robots: { index: true, follow: true },
}

export default function BootcampPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <div className="bg-[color:var(--hx-f4f8ff)] px-4 py-8 sm:px-6 lg:px-10"><TrainingCataloguePage searchParams={searchParams} /></div>
}
