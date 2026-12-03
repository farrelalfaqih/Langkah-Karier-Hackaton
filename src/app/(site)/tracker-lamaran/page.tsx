import type { Metadata } from 'next'
import { SearchCheck } from 'lucide-react'
import { CalendarCheck2, KanbanSquare } from '@/components/ui/illustrated-icons'
import { FeatureLanding } from '@/components/seo/FeatureLanding'
import { ApplicationTrackerExample } from '@/components/seo/FeatureShowcases'

export const metadata: Metadata = {
  title: 'Tracker Lamaran Kerja Online — Langkah Karier',
  description:
    'Catat dan pantau status lamaran kerja dari tahap applied, screening, interview, offer, hingga hasil akhir dalam satu dashboard.',
  alternates: { canonical: '/tracker-lamaran' },
  keywords: ['tracker lamaran kerja', 'application tracker', 'catatan lamaran kerja', 'status lamaran'],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Tracker Lamaran Kerja Online — Langkah Karier',
    description:
      'Kelola proses lamaran kerja agar jadwal, status, dan tindak lanjut tidak terlewat.',
    url: '/tracker-lamaran',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

const faqItems = [
  {
    question: 'Apa itu tracker lamaran kerja?',
    answer:
      'Tracker lamaran kerja adalah alat untuk mencatat perusahaan, posisi, tanggal melamar, status seleksi, dan catatan penting dari setiap lamaran.',
  },
  {
    question: 'Status lamaran apa saja yang dapat dicatat?',
    answer:
      'Kamu dapat mengelompokkan lamaran berdasarkan tahapan seperti Applied, Screening, Interview, Offer, dan Rejected agar progresnya mudah dipantau.',
  },
  {
    question: 'Mengapa proses lamaran perlu dicatat?',
    answer:
      'Pencatatan membantu mencegah jadwal terlewat, memudahkan tindak lanjut, dan memberikan gambaran tentang strategi melamar yang paling efektif.',
  },
  {
    question: 'Apakah data lamaran saya bersifat publik?',
    answer:
      'Tidak. Data lamaran berada di dashboard akun dan tidak ditampilkan sebagai halaman publik.',
  },
]

export default function ApplicationTrackerLandingPage() {
  return (
    <FeatureLanding
      eyebrow="Application Tracker Langkah Karier"
      title="Pantau Semua Lamaran Kerja dalam Satu Dashboard"
      description="Catat posisi yang sudah kamu lamar, simpan informasi penting, dan pantau setiap perubahan status agar proses pencarian kerja lebih teratur."
      ctaLabel="Mulai Catat Lamaran"
      ctaHref="/register?next=/dashboard/lamaran"
      secondaryLabel="Baca Panduan Tracker"
      secondaryHref="/blog/cara-memantau-lamaran-kerja"
      path="/tracker-lamaran"
      benefitsTitle="Kelola setiap tahapan rekrutmen dengan lebih rapi"
      stepsTitle="Cara menggunakan tracker lamaran kerja"
      showcase={<ApplicationTrackerExample />}
      relatedLinks={[
        {
          label: 'Cara memantau lamaran',
          href: '/blog/cara-memantau-lamaran-kerja',
          description: 'Pelajari informasi yang perlu dicatat dan kapan melakukan tindak lanjut.',
        },
        {
          label: 'Persiapkan CV',
          href: '/buat-cv',
          description: 'Buat versi CV yang sesuai sebelum mulai mencatat proses lamaran.',
        },
        {
          label: 'Analisis CV',
          href: '/analisis-cv',
          description: 'Periksa kecocokan isi CV dengan posisi tujuan sebelum melamar.',
        },
      ]}
      highlights={[
        'Catatan perusahaan, posisi, sumber, dan tanggal melamar.',
        'Status proses dari Applied hingga Offer atau Rejected.',
        'Ringkasan progres untuk melihat seluruh lamaran dengan cepat.',
        'Data tersimpan di akun dan dapat diperbarui kapan saja.',
      ]}
      benefits={[
        {
          title: 'Progres lebih terlihat',
          description:
            'Ketahui lamaran mana yang baru dikirim, sedang diproses, atau membutuhkan tindak lanjut.',
          icon: KanbanSquare,
        },
        {
          title: 'Jadwal lebih teratur',
          description:
            'Simpan tanggal dan catatan penting untuk membantu persiapan screening maupun interview.',
          icon: CalendarCheck2,
        },
        {
          title: 'Evaluasi strategi',
          description:
            'Tinjau riwayat lamaran untuk memahami posisi dan pendekatan yang memberikan respons terbaik.',
          icon: SearchCheck,
        },
      ]}
      steps={[
        {
          title: 'Tambahkan lamaran',
          description:
            'Catat perusahaan, posisi, sumber lowongan, dan tanggal saat lamaran dikirim.',
        },
        {
          title: 'Perbarui status',
          description:
            'Ubah tahap lamaran ketika mendapat screening, interview, offer, atau hasil akhir.',
        },
        {
          title: 'Tinjau progres',
          description:
            'Gunakan dashboard untuk memantau tindak lanjut dan mengevaluasi proses pencarian kerja.',
        },
      ]}
      faqItems={faqItems}
    />
  )
}
