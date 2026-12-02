import { permanentRedirect } from 'next/navigation'
import { careerGuides } from '@/lib/content/career-guides'

type GuidePageProps = {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return careerGuides.map((guide) => ({ slug: guide.slug }))
}

export default async function LegacyCareerGuidePage({ params }: GuidePageProps) {
  const { slug } = await params
  permanentRedirect(`/blog/${slug}`)
}
