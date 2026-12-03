import type { Metadata } from 'next'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BrainCircuit, Clock3, FileQuestion, ShieldCheck } from '@/components/ui/theme-icons'

import { PageContainer, PageHero } from '@/components/ui'
import { TryoutIndex } from '@/features/tryouts/components/TryoutIndex'
import { listPublishedTryouts } from '@/features/tryouts/service'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Tryout PNS dan Psikotes Kerja Online — Langkah Karier',
  description: 'Latihan tryout PNS, psikotes kerja, penalaran, dan numerik dengan durasi, hasil langsung, serta pembahasan jawaban.',
  keywords: ['tryout PNS', 'psikotes kerja', 'tes kerja online', 'latihan CPNS', 'tes penalaran'],
  alternates: { canonical: '/tryout' }, robots: { index: true, follow: true },
  openGraph: { title: 'Tryout PNS dan Psikotes Kerja — Langkah Karier', description: 'Latihan mandiri dengan hasil dan pembahasan langsung.', url: '/tryout', siteName: 'Langkah Karier', locale: 'id_ID', type: 'website' },
}

export default async function TryoutPage() {
  const exams = await listPublishedTryouts()

  return (
    <main className="min-h-screen bg-page py-10 text-heading lg:py-14">
      <PageContainer width="default">
        <PageHero
          eyebrow="Latihan seleksi kerja"
          eyebrowIcon={<BrainCircuit className="h-4 w-4" />}
          title="Tryout PNS dan Psikotes Kerja"
          description="Kenali pola soal, latih ketelitian, dan pelajari pembahasan setelah selesai. Pilih paket latihan yang dibuat dan ditinjau oleh admin Langkah Karier."
          illustration={{ src: '/images/illustrations/tryout-hero-soft.png', alt: '' }}
          priorityImage
        />
        <TryoutIndex exams={exams} />
        <section className="mt-10 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-line bg-surface p-6">
            <Clock3 className="h-6 w-6 text-brand-600" />
            <h2 className="mt-4 font-extrabold text-heading">Simulasi berdurasi</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Timer membantu membiasakan pembagian waktu saat mengerjakan soal.</p>
          </article>
          <article className="rounded-2xl border border-line bg-surface p-6">
            <FileQuestion className="h-6 w-6 text-brand-600" />
            <h2 className="mt-4 font-extrabold text-heading">Pembahasan jawaban</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Setelah selesai, lihat jawaban benar dan alasan di baliknya.</p>
          </article>
          <article className="rounded-2xl border border-line bg-surface p-6">
            <ShieldCheck className="h-6 w-6 text-brand-600" />
            <h2 className="mt-4 font-extrabold text-heading">Latihan, bukan tes resmi</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Materi bersifat latihan mandiri dan tidak mewakili BKN, instansi, atau perusahaan tertentu.</p>
          </article>
        </section>
      </PageContainer>
    </main>
  )
}
