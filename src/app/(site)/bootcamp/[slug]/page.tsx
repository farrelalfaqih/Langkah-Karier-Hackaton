import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getCurrentUser } from '@/features/auth/server'
import { TrainingDetailPage } from '@/features/training/components/TrainingDetailPage'
import { getPublishedTrainingProgram } from '@/features/training/service'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const program = await getPublishedTrainingProgram(slug)
  if (!program) return { title: 'Program tidak ditemukan | Langkah Karier', robots: { index: false, follow: false } }
  return {
    title: `${program.title} — ${program.providerName} | Langkah Karier`,
    description: program.description.slice(0, 155),
    alternates: { canonical: `/bootcamp/${program.slug}` },
    robots: { index: true, follow: true },
  }
}

export default async function BootcampDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, user] = await Promise.all([params, getCurrentUser()])
  const program = await getPublishedTrainingProgram(slug)
  if (!program) notFound()
  return <div className="bg-[color:var(--hx-f4f8ff)] px-4 py-8 sm:px-6 lg:px-10"><TrainingDetailPage program={program} authenticated={Boolean(user)} /></div>
}
