import type { Metadata } from 'next'
import { HomeLanding } from '@/components/homepage/home-landing'
import { instagramUrl } from '@/lib/site-contact'

const SITE_DESCRIPTION =
  'Platform karier berbasis AI untuk menganalisis dan membuat CV, berlatih tryout seleksi, serta memantau proses lamaran dalam satu tempat.'

function resolveSiteUrl(): string {
  const raw = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (raw) {
    try {
      return new URL(raw).toString().replace(/\/$/, '')
    } catch {
      // Fallback ke domain utama jika env tidak valid
    }
  }
  return 'https://langkahkarier.biz.id'
}

export const metadata: Metadata = {
  title: 'Langkah Karier — Platform Karier AI untuk CV dan Lamaran',
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  keywords: ['analisis CV AI', 'buat CV ATS', 'tryout psikotes', 'tracker lamaran kerja'],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Langkah Karier — Platform Karier AI untuk CV dan Lamaran',
    description:
      'Analisis dan buat CV, berlatih tryout seleksi, serta pantau proses lamaran dalam satu platform karier berbasis AI.',
    url: '/',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ akun?: string }>
}) {
  const params = searchParams ? await searchParams : undefined
  const siteUrl = resolveSiteUrl()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Langkah Karier',
        url: siteUrl,
        logo: `${siteUrl}/images/brand/logo-mark-langkah-karier.webp`,
        sameAs: [instagramUrl],
      },
      {
        '@type': 'WebApplication',
        name: 'Langkah Karier',
        url: siteUrl,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'id-ID',
        description: SITE_DESCRIPTION,
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeLanding accountDeleted={params?.akun === 'dihapus'} />
    </>
  )
}
