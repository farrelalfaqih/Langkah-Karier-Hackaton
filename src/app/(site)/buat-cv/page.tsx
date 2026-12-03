import type { Metadata } from 'next'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { LayoutTemplate, Sparkles } from '@/components/ui/theme-icons'
import { FilePenLine } from '@/components/ui/illustrated-icons'
import { FeatureLanding } from '@/components/seo/FeatureLanding'
import { ResumeBuilderExample } from '@/components/seo/FeatureShowcases'

export const metadata: Metadata = {
  title: 'Buat CV ATS-Friendly dengan AI — Langkah Karier',
  description:
    'Buat CV profesional dan ATS-friendly berdasarkan data diri, pengalaman, keahlian, pendidikan, dan target posisi dalam satu editor CV.',
  alternates: { canonical: '/buat-cv' },
  keywords: ['buat CV ATS', 'CV online', 'CV ATS friendly', 'template CV', 'CV profesional'],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Buat CV ATS-Friendly dengan AI — Langkah Karier',
    description:
      'Susun CV profesional, lihat preview, dan unduh hasilnya untuk melamar kerja.',
    url: '/buat-cv',
    siteName: 'Langkah Karier',
    locale: 'id_ID',
    type: 'website',
  },
}

const faqItems = [
  {
    question: 'Apakah CV dari Langkah Karier ramah ATS?',
    answer:
      'Template dirancang dengan struktur yang jelas dan fokus pada isi agar lebih mudah dibaca sistem ATS. Namun, hasil tetap perlu disesuaikan dengan persyaratan setiap lowongan.',
  },
  {
    question: 'Apakah saya bisa mengedit CV setelah dibuat?',
    answer:
      'Bisa. Data CV dapat diedit, disimpan sebagai draft, dilihat melalui preview, dan diperbarui kembali sesuai kebutuhan.',
  },
  {
    question: 'Informasi apa saja yang bisa dimasukkan?',
    answer:
      'Kamu dapat memasukkan data diri, ringkasan profesional, pengalaman, pendidikan, keahlian, bahasa, organisasi, proyek, sertifikasi, serta tautan LinkedIn, GitHub, dan portofolio.',
  },
  {
    question: 'Apakah AI akan membuat pengalaman yang tidak pernah saya lakukan?',
    answer:
      'Tidak seharusnya. AI digunakan untuk membantu merapikan dan mengoptimalkan informasi yang kamu berikan. Kamu tetap wajib memeriksa agar seluruh isi CV akurat dan dapat dipertanggungjawabkan.',
  },
]

export default function CvBuilderLandingPage() {
  return (
    <FeatureLanding
      eyebrow="AI CV Builder Langkah Karier"
      title="Buat CV ATS-Friendly dengan Bantuan AI"
      description="Susun CV profesional berdasarkan pengalaman dan target kariermu. Isi seluruh bagian dalam satu editor, lihat preview, lalu siapkan CV yang mudah dibaca recruiter."
      ctaLabel="Buat CV Sekarang"
      ctaHref="/register?next=/dashboard/buat-cv"
      secondaryLabel="Baca Panduan CV ATS"
      secondaryHref="/blog/cara-membuat-cv-ats-friendly"
      path="/buat-cv"
      benefitsTitle="Isi CV yang lebih terstruktur dan siap digunakan"
      stepsTitle="Dari template hingga preview CV"
      showcase={<ResumeBuilderExample />}
      relatedLinks={[
        {
          label: 'Contoh CV fresh graduate',
          href: '/blog/tips-cv-fresh-graduate-tanpa-pengalaman',
          description: 'Lihat struktur dan contoh isi CV untuk kandidat tanpa pengalaman kerja formal.',
        },
        {
          label: 'Menulis pengalaman magang',
          href: '/blog/cara-menulis-pengalaman-magang-di-cv',
          description: 'Ubah pengalaman magang menjadi poin yang konkret dan relevan.',
        },
        {
          label: 'Cek hasil CV',
          href: '/analisis-cv',
          description: 'Evaluasi isi CV setelah selesai dibuat dan tentukan prioritas perbaikannya.',
        },
      ]}
      highlights={[
        'Editor CV terpadu dengan penyimpanan draft.',
        'Template profesional dengan struktur yang mudah dibaca.',
        'Preview CV untuk memeriksa hasil sebelum digunakan.',
        'Bantuan AI untuk merapikan isi berdasarkan data yang kamu berikan.',
      ]}
      benefits={[
        {
          title: 'Struktur yang jelas',
          description:
            'Susun informasi penting dalam urutan yang mudah dipahami recruiter dan sistem ATS.',
          icon: LayoutTemplate,
        },
        {
          title: 'Isi lebih relevan',
          description:
            'Sesuaikan ringkasan dan pengalaman dengan target posisi tanpa mengarang informasi baru.',
          icon: Sparkles,
        },
        {
          title: 'Mudah diperbarui',
          description:
            'Simpan beberapa CV dan perbarui isinya saat pengalaman atau target kariermu berubah.',
          icon: FilePenLine,
        },
      ]}
      steps={[
        {
          title: 'Pilih template dan target',
          description:
            'Tentukan tampilan CV, posisi tujuan, dan level karier yang sesuai.',
        },
        {
          title: 'Lengkapi informasi',
          description:
            'Isi data diri, pengalaman, pendidikan, keahlian, proyek, dan informasi pendukung.',
        },
        {
          title: 'Periksa dan gunakan',
          description:
            'Tinjau preview, koreksi informasi, lalu siapkan CV untuk kebutuhan lamaran.',
        },
      ]}
      faqItems={faqItems}
    />
  )
}
