import type { Metadata } from 'next'
import { HomeLanding } from '@/components/homepage/home-landing'

export const metadata: Metadata = {
  title: 'Langkah Karier — Platform Karier AI untuk CV dan Lamaran',
  description:
    'Platform karier berbasis AI untuk menganalisis dan membuat CV, berlatih tryout seleksi, serta memantau proses lamaran dalam satu tempat.',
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
  return <HomeLanding accountDeleted={params?.akun === 'dihapus'} />
}
