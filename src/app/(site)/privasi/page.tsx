import type { Metadata } from 'next'
import Image from 'next/image'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowUp,
  ChevronDown,
  CircleCheck,
  CreditCard,
  Eye,
  Info,
  ListChecks,
  Mail,
  MessageCircleQuestionMark,
  PencilLine,
  Trash2,
  Undo2,
  UserRound,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import {
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  ShieldCheck,
} from '@/components/ui/theme-icons'

import {
  complaintFormUrl,
  supportAddress,
  supportEmail,
  supportEmailHref,
} from '@/lib/site-contact'
import SectionLink from '@/components/layout/SectionLink'

// Perbarui setiap kali isi kebijakan berubah secara material.
const EFFECTIVE_DATE = '12 November 2026'

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — Langkah Karier',
  description:
    'Komitmen Langkah Karier dalam menjaga data pribadi dan CV pengguna, serta hak Anda atas data tersebut.',
  alternates: { canonical: '/privasi' },
  robots: { index: true, follow: true },
}

const sections = [
  { id: 'pengendali', title: 'Siapa kami' },
  { id: 'data', title: 'Data yang kami kumpulkan' },
  { id: 'tujuan', title: 'Untuk apa data digunakan' },
  { id: 'ai', title: 'Pemrosesan CV dengan AI' },
  { id: 'masa-simpan', title: 'Berapa lama data disimpan' },
  { id: 'keamanan', title: 'Komitmen keamanan' },
  { id: 'hak', title: 'Hak Anda' },
  { id: 'cookie', title: 'Cookie' },
  { id: 'perubahan', title: 'Perubahan kebijakan' },
  { id: 'kontak', title: 'Hubungi kami' },
] as const

const highlights: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'File CV tidak disimpan lama',
    description:
      'File CV yang Anda unggah dihapus otomatis setelah analisis selesai diproses. Laporan Anda tetap tersedia di akun.',
    icon: Clock,
  },
  {
    title: 'Data tidak dijual',
    description:
      'Kami tidak menjual data pribadi dan tidak memakai CV Anda untuk iklan. CV, laporan, dan data lamaran tidak dipublikasikan.',
    icon: ShieldCheck,
  },
  {
    title: 'Anda memegang kendali',
    description:
      'Anda dapat menghapus laporan, CV, atau seluruh akun kapan saja melalui dashboard.',
    icon: UserRound,
  },
]

const dataTypes: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'Data akun',
    description: 'Nama dan alamat email yang Anda gunakan untuk mendaftar.',
    icon: UserRound,
  },
  {
    title: 'CV dan analisis',
    description:
      'CV yang Anda unggah atau susun, target posisi, deskripsi lowongan, dan hasil analisis.',
    icon: FileText,
  },
  {
    title: 'Lamaran dan aktivitas',
    description: 'Data lamaran, hasil tryout, dan progres belajar yang Anda catat sendiri.',
    icon: BriefcaseBusiness,
  },
  {
    title: 'Transaksi',
    description:
      'Riwayat pembelian paket dan kredit. Kami tidak menyimpan data kartu atau rekening Anda.',
    icon: CreditCard,
  },
  {
    title: 'Informasi teknis',
    description: 'Informasi yang diperlukan untuk menjaga keamanan akun dan layanan.',
    icon: ShieldCheck,
  },
]

const retention: Array<{ label: string; text: string }> = [
  {
    label: 'File CV',
    text: 'Dihapus otomatis tidak lama setelah analisis selesai.',
  },
  {
    label: 'Laporan analisis',
    text: 'Disimpan selama akun Anda aktif, atau sampai Anda menghapusnya.',
  },
  {
    label: 'Data yang Anda hapus',
    text: 'Dihapus permanen dari sistem kami dalam jangka waktu yang wajar.',
  },
  {
    label: 'Catatan transaksi',
    text: 'Tetap disimpan untuk memenuhi kewajiban pencatatan, tanpa data profil Anda bila akun dihapus.',
  },
]

const rights: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: 'Mengakses data',
    description: 'Melihat dan mendapatkan salinan data Anda.',
    icon: Eye,
  },
  {
    title: 'Memperbaiki data',
    description: 'Mengubah data yang tidak akurat langsung melalui dashboard.',
    icon: PencilLine,
  },
  {
    title: 'Menghapus data',
    description: 'Menghapus laporan, CV, atau seluruh akun melalui menu Profil.',
    icon: Trash2,
  },
  {
    title: 'Menarik persetujuan',
    description: 'Menghentikan penggunaan layanan kapan saja.',
    icon: Undo2,
  },
  {
    title: 'Bertanya atau mengadu',
    description: 'Mengajukan pertanyaan, keberatan, atau pengaduan melalui kontak kami.',
    icon: MessageCircleQuestionMark,
  },
]

function TocList() {
  return (
    <ol className="space-y-0.5 text-sm">
      {sections.map((section, index) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            className="group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[color:var(--hx-607ca7)] transition hover:bg-[color:var(--hx-eff6ff)] hover:text-brand-700 focus-visible:bg-[color:var(--hx-eff6ff)] focus-visible:text-brand-700"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[color:var(--hx-f2f7ff)] text-[11px] font-bold text-[color:var(--hx-607ca7)] transition group-hover:bg-brand-600 group-hover:text-white">
              {index + 1}
            </span>
            <span className="font-semibold">{section.title}</span>
          </a>
        </li>
      ))}
    </ol>
  )
}

function SectionCard({
  id,
  number,
  title,
  children,
}: {
  id: string
  number: number
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-28 rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-6 shadow-[0_1px_2px_rgba(9,27,74,.04)] sm:p-8"
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-base font-extrabold text-white"
        >
          {number}
        </span>
        <h2
          id={`${id}-title`}
          className="text-xl font-extrabold tracking-tight text-[color:var(--hx-091b4a)] sm:text-2xl"
        >
          {title}
        </h2>
      </div>
      <div className="mt-6 space-y-5 text-[15px] leading-7 text-[color:var(--hx-304867)]">{children}</div>
    </section>
  )
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <CircleCheck className="mt-1 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function Callout({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning'
  children: React.ReactNode
}) {
  const styles =
    tone === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : 'border-[color:var(--hx-dbeafe)] bg-[color:var(--hx-eff6ff)] text-[color:var(--hx-1e3a8a)]'
  const iconColor = tone === 'warning' ? 'text-amber-600' : 'text-brand-600'

  return (
    <div className={`flex gap-3 rounded-2xl border p-4 text-sm leading-6 ${styles}`}>
      <Info className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}

export default function PrivacyPage() {
  return (
    <div className="bg-[color:var(--hx-f2f7ff)] px-4 py-10 text-[color:var(--hx-091b4a)] sm:px-6 lg:px-12 lg:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="relative overflow-hidden rounded-[28px] border border-[color:var(--hx-e1ecfc)] bg-gradient-to-br from-white via-[color:var(--hx-f7faff)] to-[color:var(--hx-e6f0ff)] p-7 sm:p-10 lg:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[color:var(--hx-bfdbfe)]/50 blur-3xl"
          />
          <div className="relative grid items-center gap-8 md:grid-cols-[1.25fr_.75fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-[color:var(--hx-dbeafe)] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[.14em] text-brand-600">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Kebijakan Privasi
              </p>
              <h1 className="mt-5 text-3xl font-extrabold leading-[1.15] tracking-[-.03em] sm:text-4xl lg:text-5xl">
                Komitmen kami menjaga data dan CV Anda
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[color:var(--hx-607ca7)] sm:text-lg sm:leading-8">
                CV dan riwayat karier adalah data yang sangat pribadi. Halaman ini menjelaskan data apa
                yang kami kumpulkan, untuk apa kami menggunakannya, dan bagaimana Anda tetap memegang
                kendali atasnya.
              </p>
              <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-semibold text-[color:var(--hx-607ca7)]">
                <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--hx-e1ecfc)] bg-white px-3 py-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  Berlaku sejak {EFFECTIVE_DATE}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--hx-e1ecfc)] bg-white px-3 py-1.5">
                  <ListChecks className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  Mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi
                </span>
              </div>
            </div>

            <div className="relative mx-auto hidden aspect-[3/2] w-full max-w-sm md:block">
              <Image
                src="/images/illustrations/career-security-soft.webp"
                alt=""
                fill
                priority
                sizes="(min-width: 768px) 360px, 0px"
                className="object-contain"
              />
            </div>
          </div>
        </header>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon
            return (
              <article
                key={item.title}
                className="rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-6 shadow-[0_1px_2px_rgba(9,27,74,.04)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--hx-eff6ff)] text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-bold">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-[color:var(--hx-607ca7)]">{item.description}</p>
              </article>
            )
          })}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-8">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <details className="group rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
                Daftar isi
                <ChevronDown
                  className="h-4 w-4 text-[color:var(--hx-607ca7)] transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <nav aria-label="Daftar isi" className="mt-3">
                <TocList />
              </nav>
            </details>

            <nav
              aria-label="Daftar isi"
              className="hidden rounded-[20px] border border-[color:var(--hx-e1ecfc)] bg-white p-4 lg:block"
            >
              <p className="px-2.5 pb-2 pt-1 text-xs font-bold uppercase tracking-[.14em] text-[color:var(--hx-607ca7)]">
                Daftar isi
              </p>
              <TocList />
            </nav>
          </aside>

          <div className="space-y-5">
            <SectionCard id="pengendali" number={1} title="Siapa kami">
              <p>
                Langkah Karier adalah platform pendamping karier untuk menganalisis dan menyusun CV,
                berlatih tryout, mengikuti bootcamp, dan mencatat proses lamaran. Langkah Karier bertanggung
                jawab atas data pribadi yang Anda berikan di platform ini.
              </p>
              <dl className="grid gap-3 rounded-2xl bg-[color:var(--hx-f7faff)] p-4 text-sm sm:grid-cols-[6rem_1fr]">
                <dt className="font-bold text-[color:var(--hx-091b4a)]">Alamat</dt>
                <dd>{supportAddress}</dd>
                <dt className="font-bold text-[color:var(--hx-091b4a)]">Email</dt>
                <dd>
                  <a
                    href={supportEmailHref}
                    className="break-all font-semibold text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline"
                  >
                    {supportEmail}
                  </a>
                </dd>
              </dl>
            </SectionCard>

            <SectionCard id="data" number={2} title="Data yang kami kumpulkan">
              <p>Kami hanya mengumpulkan data yang diperlukan untuk menjalankan fitur yang Anda pakai.</p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {dataTypes.map((item) => {
                  const Icon = item.icon
                  return (
                    <li
                      key={item.title}
                      className="flex gap-3 rounded-2xl border border-[color:var(--hx-e1ecfc)] bg-[color:var(--hx-fbfdff)] p-4"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-eff6ff)] text-brand-600">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-bold text-[color:var(--hx-091b4a)]">{item.title}</span>
                        <span className="mt-0.5 block text-sm leading-6 text-[color:var(--hx-607ca7)]">
                          {item.description}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              <Callout tone="warning">
                Mohon tidak mencantumkan data yang tidak diperlukan untuk melamar kerja di dalam CV, seperti
                nomor KTP, data kesehatan, agama, atau data keuangan.
              </Callout>
            </SectionCard>

            <SectionCard id="tujuan" number={3} title="Untuk apa data digunakan">
              <CheckList
                items={[
                  'Menyediakan layanan yang Anda pilih, seperti analisis CV, CV Builder, tracker lamaran, tryout, dan kelas.',
                  'Memproses pembayaran serta mencatat penggunaan kredit dan paket.',
                  'Mengirim email penting terkait akun dan layanan.',
                  'Menjaga keamanan akun dan mencegah penyalahgunaan layanan.',
                  'Memberikan rekomendasi langkah berikutnya berdasarkan aktivitas Anda di platform.',
                  'Menampilkan peringkat simulasi tryout dengan nama samaran, hanya bila Anda mengaktifkannya.',
                ]}
              />
              <Callout>
                Kami tidak menjual data pribadi, tidak memakainya untuk iklan, dan tidak membagikan CV Anda
                kepada perusahaan perekrut tanpa tindakan Anda sendiri.
              </Callout>
            </SectionCard>

            <SectionCard id="ai" number={4} title="Pemrosesan CV dengan AI">
              <p>
                Saat Anda meminta analisis CV atau memakai fitur AI, isi CV Anda diproses dengan teknologi AI
                untuk menghasilkan laporan dan saran. Pemrosesan ini dapat melibatkan mitra teknologi,
                termasuk yang berlokasi di luar Indonesia, dan hanya dilakukan untuk menghasilkan hasil yang
                Anda minta.
              </p>
              <CheckList
                items={[
                  'Kami tidak memakai CV Anda untuk melatih model AI.',
                  'Hasil AI adalah rekomendasi, bukan jaminan diterima kerja. Tinjau kembali setiap saran sebelum dipakai.',
                  'Jangan mencantumkan pengalaman atau angka yang tidak benar di CV Anda.',
                ]}
              />
            </SectionCard>

            <SectionCard id="masa-simpan" number={5} title="Berapa lama data disimpan">
              <dl className="divide-y divide-[color:var(--hx-e1ecfc)] overflow-hidden rounded-2xl border border-[color:var(--hx-e1ecfc)]">
                {retention.map((row) => (
                  <div
                    key={row.label}
                    className="grid gap-1 bg-white p-4 sm:grid-cols-[11rem_1fr] sm:gap-4"
                  >
                    <dt className="font-bold text-[color:var(--hx-091b4a)]">{row.label}</dt>
                    <dd className="text-[color:var(--hx-304867)]">{row.text}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>

            <SectionCard id="keamanan" number={6} title="Komitmen keamanan">
              <CheckList
                items={[
                  'Kami menerapkan langkah pengamanan teknis dan organisasi yang wajar untuk melindungi data Anda.',
                  'Akses terhadap data pribadi dibatasi hanya untuk keperluan menjalankan layanan.',
                  'Mitra yang membantu menjalankan layanan hanya memproses data sesuai keperluan dan wajib menjaga kerahasiaannya.',
                  'CV dan laporan Anda tidak dapat diakses publik.',
                ]}
              />
              <p className="text-sm text-[color:var(--hx-607ca7)]">
                Tidak ada sistem yang sepenuhnya bebas risiko. Bila terjadi kegagalan pelindungan data
                pribadi, kami akan memberi tahu Anda sesuai ketentuan peraturan perundang-undangan.
              </p>
            </SectionCard>

            <SectionCard id="hak" number={7} title="Hak Anda">
              <ul className="grid gap-3 sm:grid-cols-2">
                {rights.map((item) => {
                  const Icon = item.icon
                  return (
                    <li
                      key={item.title}
                      className="flex gap-3 rounded-2xl border border-[color:var(--hx-e1ecfc)] bg-[color:var(--hx-fbfdff)] p-4"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--hx-eff6ff)] text-brand-600">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-bold text-[color:var(--hx-091b4a)]">{item.title}</span>
                        <span className="mt-0.5 block text-sm leading-6 text-[color:var(--hx-607ca7)]">
                          {item.description}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
              <Callout>
                Saat akun dihapus, data pribadi Anda ikut dihapus. Sisa kredit dan masa aktif paket tidak
                dapat dikembalikan setelah akun dihapus.
              </Callout>
            </SectionCard>

            <SectionCard id="cookie" number={8} title="Cookie">
              <p>
                Kami hanya memakai cookie yang diperlukan agar Anda tetap masuk ke akun dan agar layanan
                berjalan aman. Kami tidak memakai cookie iklan atau pelacak pihak ketiga.
              </p>
            </SectionCard>

            <SectionCard id="perubahan" number={9} title="Perubahan kebijakan">
              <p>
                Kami dapat memperbarui kebijakan ini mengikuti perubahan layanan atau peraturan. Tanggal
                berlaku di bagian atas halaman akan diperbarui, dan perubahan penting akan kami informasikan
                melalui email atau dashboard.
              </p>
            </SectionCard>

            <section
              id="kontak"
              aria-labelledby="kontak-title"
              className="scroll-mt-28 overflow-hidden rounded-[20px] bg-[color:var(--hx-091b4a)] p-6 text-white sm:p-8"
            >
              <div className="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-base font-extrabold"
                >
                  10
                </span>
                <h2 id="kontak-title" className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Hubungi kami
                </h2>
              </div>
              <p className="mt-5 max-w-2xl leading-7 text-white/80">
                Untuk pertanyaan, permintaan data, atau pengaduan terkait privasi, hubungi kami melalui salah
                satu kanal berikut.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <a
                  href={supportEmailHref}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-all">{supportEmail}</span>
                </a>
                <a
                  href={complaintFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Form Pengaduan dan Kendala
                </a>
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-[color:var(--hx-607ca7)]">
              <p>
                Lihat juga{' '}
                <SectionLink
                  sectionId="tentang"
                  className="font-semibold text-brand-600 hover:text-brand-700"
                >
                  Tentang Kami
                </SectionLink>
                .
              </p>
              <a
                href="#"
                className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                Kembali ke atas
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
