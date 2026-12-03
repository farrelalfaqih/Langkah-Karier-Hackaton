import type { Metadata } from 'next'
import { FileCheck2, ListChecks, ScanSearch } from '@/components/ui/illustrated-icons'
import { FeatureLanding } from '@/components/seo/FeatureLanding'
import { AnalysisReportExample } from '@/components/seo/FeatureShowcases'
import { getAnalysisCreditsPerReport } from '@/features/wallet/lib/config'

export const metadata: Metadata = {
  title: 'Analisis CV AI dan Cek CV ATS — Langkah Karier',
  description:
    'Analisis CV dengan AI untuk memeriksa struktur, relevansi isi, keterbacaan ATS, dan memperoleh rekomendasi perbaikan sesuai target posisi.',
  alternates: { canonical: '/analisis-cv' },
  keywords: ['analisis CV AI', 'cek CV ATS', 'review CV', 'skor CV', 'evaluasi CV'],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Analisis CV AI dan Cek CV ATS — Langkah Karier',
    description:
      'Kenali kekuatan CV dan bagian yang perlu diperbaiki sebelum melamar kerja.',
    url: '/analisis-cv',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

const faqItems = [
  {
    question: 'Apa yang diperiksa oleh CV Analyzer Langkah Karier?',
    answer:
      'CV Analyzer memeriksa struktur, kelengkapan informasi, relevansi pengalaman dan keahlian, keterbacaan, serta kesesuaian isi dengan target posisi yang kamu pilih.',
  },
  {
    question: 'Apakah hasil analisis menjamin lolos rekrutmen?',
    answer:
      'Tidak. Hasil analisis adalah panduan untuk memperbaiki CV, sedangkan keputusan rekrutmen tetap ditentukan perusahaan berdasarkan seluruh proses seleksi.',
  },
  {
    question: 'Apakah analisis CV bisa digunakan oleh fresh graduate?',
    answer:
      'Bisa. Mahasiswa dan fresh graduate dapat menonjolkan pendidikan, proyek, organisasi, sertifikasi, dan keterampilan yang relevan meski pengalaman kerja masih terbatas.',
  },
  {
    question: 'Apakah file CV saya dapat dilihat pengguna lain?',
    answer:
      'Tidak. File CV disimpan secara privat dan hanya dapat diakses oleh pemilik akun serta pengelola yang berwenang untuk menjalankan layanan. Laporan analisis dan teks CV disimpan selama akunmu aktif; file PDF CV dihapus 7 hari setelah analisis selesai. Kamu bisa menghapus laporan atau akunmu kapan saja.',
  },
]

export default function CvAnalysisLandingPage() {
  const creditsPerReport = getAnalysisCreditsPerReport()

  return (
    <FeatureLanding
      eyebrow="CV Analyzer Langkah Karier"
      title="Analisis CV AI untuk Mengetahui Kesiapan CV-mu"
      description="Periksa kualitas CV sebelum dikirim ke recruiter. Langkah Karier membantu mengevaluasi isi, struktur, keterbacaan ATS, dan relevansi CV terhadap target pekerjaanmu."
      ctaLabel="Mulai Analisis CV"
      ctaHref="/register?next=/dashboard/analisis-baru"
      secondaryLabel="Pelajari Cara Membuat CV ATS"
      secondaryHref="/blog/cara-membuat-cv-ats-friendly"
      path="/analisis-cv"
      benefitsTitle="Apa yang dievaluasi dalam analisis CV AI"
      stepsTitle="Dari unggah CV sampai laporan siap ditinjau"
      showcase={<AnalysisReportExample />}
      relatedLinks={[
        {
          label: 'Cara mengecek CV ATS',
          href: '/blog/cara-mengecek-cv-ats-dan-kesalahan-umum',
          description: 'Pelajari pemeriksaan dasar dan kesalahan CV yang sering menghambat keterbacaan.',
        },
        {
          label: 'CV ATS vs CV kreatif',
          href: '/blog/perbedaan-cv-ats-dan-cv-kreatif',
          description: 'Pilih format CV sesuai jalur lamaran dan kebutuhan posisi.',
        },
        {
          label: 'Buat CV ATS',
          href: '/buat-cv',
          description: 'Susun ulang CV dalam struktur yang rapi dan mudah ditinjau.',
        },
      ]}
      highlights={[
        'Evaluasi CV berdasarkan target posisi yang ingin dilamar.',
        'Ringkasan kekuatan, kelemahan, dan prioritas perbaikan.',
        'Saran yang dapat ditinjau kembali sebelum diterapkan ke CV.',
        'Pilihan analisis berbayar atau gratis melalui promosi yang diverifikasi.',
      ]}
      benefits={[
        {
          title: 'Cek struktur CV',
          description:
            'Pastikan bagian penting seperti ringkasan, pengalaman, pendidikan, dan keahlian tersusun dengan jelas.',
          icon: ScanSearch,
        },
        {
          title: 'Sesuaikan dengan posisi',
          description:
            'Lihat apakah pengalaman dan kata kunci dalam CV sudah relevan dengan pekerjaan tujuanmu.',
          icon: FileCheck2,
        },
        {
          title: 'Prioritaskan perbaikan',
          description:
            'Dapatkan daftar saran agar kamu tahu bagian mana yang sebaiknya diperbaiki lebih dahulu.',
          icon: ListChecks,
        },
      ]}
      steps={[
        {
          title: 'Unggah CV',
          description:
            'Masuk ke akun, pilih target posisi, lalu unggah CV yang ingin dianalisis.',
        },
        {
          title: 'Pilih metode analisis',
          description:
            `Gunakan ${creditsPerReport} Kredit dari paket, pembelian, voucher, atau bonus kampanye.`,
        },
        {
          title: 'Pelajari hasilnya',
          description:
            'Baca skor dan rekomendasi, kemudian terapkan perbaikan yang relevan pada CV.',
        },
      ]}
      faqItems={faqItems}
    />
  )
}
