import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Mail,
  MapPin,
  Phone,
  Sparkle,
} from 'lucide-react'
// Ikon bertema: ikon terang di tema biasa, ikon Halloween di tema Halloween (lihat theme-icons.ts).
import { BrainCircuit, ClipboardList } from '@/components/ui/theme-icons'
import {
  complaintFormUrl,
  instagramUrl,
  supportAddress,
  supportEmail,
  supportEmailHref,
  supportPhoneDisplay,
  supportPhoneHref,
} from '@/lib/site-contact'
import { UserRoundPlus } from '@/components/ui/illustrated-icons'
import { BriefcaseBusiness, FilePenLine, FileSearch, FileUp, ChartNoAxesColumnIncreasing } from '@/components/ui/illustrated-icons'
import { formatRupiah } from '@/features/payment/lib/config'
import {
  getAnalysisCreditsPerReport,
  getResumeAiLimitedDailyLimit,
  getResumeAiPassDailyLimit,
} from '@/features/wallet/lib/config'
import {
  GO_PLANS,
  getDefaultGoPlan,
  pricePerDay,
  resolveGoPlanPrice,
  savingsVsMonthlyPlan,
} from '@/features/wallet/lib/go-plans'
import SectionLink from '../layout/SectionLink'
import { LaptopPreview } from './laptop-preview'
import { LaptopScrollReveal } from './laptop-scroll-reveal'
import s from './home-landing.module.css'

const startUrl = '/register?next=/dashboard'
const paidUrl = '/dashboard/saldo#paket-langkah-go'
const shareUrl = '/dashboard/saldo'

const platformFeatures = [
  {
    title: 'Analisis CV dengan AI',
    description:
      'Dapatkan evaluasi CV, temukan kekuatan dan bagian yang perlu diperbaiki, serta rekomendasi sesuai target pekerjaanmu.',
    href: '/analisis-cv',
    icon: FileSearch,
    color: 'blue',
  },
  {
    title: 'Buat CV dengan AI',
    description:
      'Buat dan optimalkan CV profesional berdasarkan pengalaman, keahlian, serta posisi yang ingin kamu lamar.',
    href: '/buat-cv',
    icon: FilePenLine,
    color: 'green',
  },
  {
    title: 'Latihan Tryout & Psikotes',
    description:
      'Kerjakan simulasi SKD CPNS dan psikotes kerja lengkap dengan timer, skor langsung, dan pembahasan jawaban.',
    href: '/tryout',
    icon: BrainCircuit,
    color: 'blue',
  },
  {
    title: 'Pantau Lamaran Kerja',
    description:
      'Simpan dan kelola proses lamaran dari tahap applied, interview, hingga hasil akhir dalam satu dashboard.',
    href: '/tracker-lamaran',
    icon: ChartNoAxesColumnIncreasing,
    color: 'green',
  },
]

const features = [
  {
    icon: FileSearch,
    title: 'Cek Skor CV',
    description:
      'Scan CV-mu untuk mendapatkan analisis mendalam dan rekomendasi perbaikan sebelum melamar.',
    detail: 'Kenali potensi CV-mu',
    color: 'blue',
    href: '/analisis-cv',
    linkLabel: 'Pelajari Analisis CV',
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: 'Track Lamaran',
    description:
      'Simpan dan pantau semua lamaran kerja, dari baru dikirim sampai tahap interview, dalam satu tempat.',
    detail: 'Setiap lamaran, lebih teratur',
    color: 'green',
    href: '/tracker-lamaran',
    linkLabel: 'Pelajari Tracker Lamaran',
  },
  {
    icon: FilePenLine,
    title: 'Buat CV AI',
    description:
      'Susun dan rapikan CV profesional yang siap kirim dengan template bersih serta saran AI.',
    detail: 'CV siap dalam hitungan menit',
    color: 'violet',
    href: '/buat-cv',
    linkLabel: 'Pelajari Buat CV',
  },
  {
    icon: BrainCircuit,
    title: 'Latihan Tryout',
    description:
      'Kerjakan latihan PNS, psikotes kerja, penalaran, dan numerik dengan timer, nilai, serta pembahasan.',
    detail: 'Latihan lebih terukur',
    color: 'blue',
    href: '/tryout',
    linkLabel: 'Lihat Tryout',
  },
]

const steps = [
  {
    icon: UserRoundPlus,
    title: 'Buat Akun',
    description:
      'Daftar dan lengkapi profil untuk memulai perjalanan kariermu.',
  },
  {
    icon: FileUp,
    title: 'Unggah CV',
    description:
      'Dapatkan analisis dan rekomendasi untuk memperkuat CV-mu.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Sesuaikan & Lamar',
    description:
      'Optimalkan CV sesuai posisi tujuanmu, lalu kirim lamaran dengan lebih percaya diri.',
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: 'Pantau Progres',
    description:
      'Catat dan pantau status semua lamaran dalam satu dashboard.',
  },
]

const questions = [
  {
    question: 'Apa itu Langkah Karier?',
    answer:
      'Langkah Karier adalah platform karier berbasis AI yang membantu pencari kerja menganalisis dan membuat CV, berlatih tryout seleksi, serta mengelola proses lamaran dalam satu tempat.',
  },
  {
    question: 'Apa saja fitur yang tersedia di Langkah Karier?',
    answer:
      'Langkah Karier menyediakan CV Analyzer, AI CV Builder, Tryout & Psikotes, Bootcamp & Pelatihan, serta Application Tracker untuk membantu pengguna dari tahap persiapan hingga proses melamar pekerjaan.',
  },
  {
    question: 'Apa fungsi CV Analyzer Langkah Karier?',
    answer:
      'CV Analyzer membantu mengevaluasi struktur, isi, pengalaman, keahlian, dan aspek lain dalam CV serta memberikan rekomendasi perbaikan dengan bantuan AI.',
  },
  {
    question: 'Apakah saya bisa membuat CV langsung di Langkah Karier?',
    answer:
      'Ya. Melalui AI CV Builder, kamu dapat membuat dan mengoptimalkan CV berdasarkan data diri, pengalaman, keahlian, target posisi, serta kebutuhan pekerjaan.',
  },
  {
    question: 'Apakah tersedia latihan tryout dan psikotes kerja?',
    answer:
      'Ya. Langkah Karier menyediakan simulasi tryout PNS dan psikotes kerja lengkap dengan timer pengerjaan, skor otomatis, serta pembahasan jawaban.',
  },
  {
    question: 'Apa itu Application Tracker?',
    answer:
      'Application Tracker membantu kamu mencatat dan memantau status setiap lamaran, seperti Applied, Screening, Interview, Offer, maupun Rejected.',
  },
  {
    question: 'Apakah saya harus membuat akun?',
    answer:
      'Beberapa informasi dapat diakses secara publik, tetapi akun diperlukan untuk menggunakan dan menyimpan fitur personal seperti analisis CV, CV Builder, serta tracker lamaran.',
  },
  {
    question: 'Apakah Langkah Karier hanya untuk fresh graduate?',
    answer:
      'Tidak. Langkah Karier dapat digunakan oleh mahasiswa, fresh graduate, maupun pencari kerja berpengalaman yang ingin mempersiapkan CV dan mengelola perjalanan karier dengan lebih terarah.',
  },
]

function Note({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={`${s.note} ${className}`}
    >
      {children}
    </div>
  )
}

export function DoodleArrow({
  className = '',
}: {
  className?: string
}) {
  return (
    <svg
      className={`${s.doodleArrow} ${className}`}
      viewBox="0 0 115 64"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 9c12 35 69 45 95 12M84 20l19-3-2 20"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Heading({
  children,
  description,
}: {
  children: ReactNode
  description: string
}) {
  return (
    <div className={s.sectionHeading}>
      <h2>{children}</h2>
      <p>{description}</p>
    </div>
  )
}

const promoEndFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})

export function HomeLanding({ accountDeleted = false }: { accountDeleted?: boolean } = {}) {
  const now = new Date()
  const defaultPlan = getDefaultGoPlan()
  const resolvedPlans = GO_PLANS.map((plan) => {
    const pricing = resolveGoPlanPrice(plan, now)
    return {
      plan,
      pricing,
      perDay: pricePerDay(pricing.price, plan.days),
      savings: savingsVsMonthlyPlan(plan, now),
    }
  })
  const minPlanPrice = Math.min(...resolvedPlans.map((item) => item.pricing.price))
  const defaultPricing = resolveGoPlanPrice(defaultPlan, now)
  const creditsPerReport = getAnalysisCreditsPerReport()
  const dailyLimit = getResumeAiPassDailyLimit()
  const limitedDailyLimit = getResumeAiLimitedDailyLimit()

  const faqItems = [
    {
      question: 'Berapa biaya cek CV?',
      answer: `${creditsPerReport} Kredit digunakan untuk satu laporan CV yang berhasil. Paket Langkah Go tersedia mulai ${formatRupiah(minPlanPrice)} (7, 30, dan 90 hari); paket ${defaultPlan.days} hari seharga ${formatRupiah(defaultPricing.price)} mencakup AI Builder (${defaultPlan.maxGenerations} proses mode normal hingga ${dailyLimit}/hari, lalu maksimal ${limitedDailyLimit} proses per hari sampai paket berakhir), seluruh tryout Premium, serta ${defaultPlan.bonusCredits} Kredit. Kredit juga dapat dibeli terpisah, diperoleh dari voucher, atau bonus kampanye.`,
    },
    ...questions,
    {
      question: 'Apakah data CV saya aman?',
      answer:
        'File CV disimpan secara privat dan hanya digunakan untuk menjalankan layanan yang kamu minta. Laporan analisis dan teks CV disimpan selama akunmu aktif; file PDF CV dihapus 7 hari setelah analisis selesai. Kamu bisa menghapus laporan atau akunmu kapan saja. Pembayaran diproses otomatis melalui Duitku.',
    },
  ]

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://langkahkarier.biz.id/#website',
        name: 'Langkah Karier',
        alternateName: 'LangkahKarier',
        url: 'https://langkahkarier.biz.id/',
        publisher: { '@id': 'https://langkahkarier.biz.id/#organization' },
      },
      {
        '@type': 'Organization',
        '@id': 'https://langkahkarier.biz.id/#organization',
        name: 'Langkah Karier',
        url: 'https://langkahkarier.biz.id/',
        description: 'Platform karier untuk analisis CV, pembuatan CV, latihan tryout, dan pengelolaan lamaran kerja.',
        email: supportEmail,
        sameAs: [instagramUrl],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: supportEmail,
          availableLanguage: ['Indonesian'],
        },
        logo: {
          '@type': 'ImageObject',
          url: 'https://langkahkarier.biz.id/images/brand/logo-mark-langkah-karier.webp',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  }

  return (
    <div className={s.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />

      {accountDeleted && (
        <div role="status" className="bg-[color:var(--hx-f7faff)] pt-6">
          <div className={`${s.container} flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-950 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <p className="font-bold">Akun kamu telah dihapus permanen.</p>
              <p className="mt-0.5 text-xs leading-5 text-emerald-900">
                Seluruh data pribadi, CV, laporan analisis, dan file telah dihapus. Kamu selalu dapat mendaftar ulang dengan email yang sama kapan saja.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
            >
              Tutup pesan
            </Link>
          </div>
        </div>
      )}

      <section
        id="beranda"
        className={s.hero}
      >
        <div className={`${s.container} ${s.heroGrid}`}>
          <div className={s.heroCopy}>
            <p className={s.overline}>
              <span /> TEMAN LANGKAH KARIERMU
            </p>

            <h1>
              Analisis CV, buat CV,
              <br />
              <span className={s.underline}>
                dan kelola lamaran kerja.
                <svg
                  viewBox="0 0 390 25"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 16Q155 0 380 11M29 22Q214 8 352 17"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className={s.heroDescription}>
              Langkah Karier membantu kamu mengevaluasi dan menyusun CV dengan AI,
              berlatih tryout seleksi, serta mencatat seluruh proses
              lamaran dalam satu dashboard.
            </p>

            <div className={s.heroActions}>
              <Link
                href={startUrl}
                className={s.primary}
              >
                Mulai Sekarang <ArrowRight size={18} />
              </Link>

              <SectionLink
                sectionId="cara-kerja"
                className={s.textLink}
              >
                Lihat cara kerja <ArrowRight size={16} />
              </SectionLink>
            </div>

            <p className={s.heroFootnote}>
              <Check size={15} /> Analisis CV
              <span>·</span>
              Buat CV AI
              <span>·</span>
              Tracker lamaran
            </p>
          </div>

          <div className={s.heroVisual}>
            <Image
              src="/images/illustrations/dashboard-welcome-soft.webp"
              alt="Ilustrasi persiapan karier bersama Langkah Karier"
              width={1100}
              height={825}
              sizes="(max-width: 900px) 90vw, 48vw"
              priority
              unoptimized
              className={`${s.heroImage} halloween:hidden!`}
            />
            <Image
              src="/images/illustrations/halloween/dashboard-welcome.webp?v=2"
              alt="Ilustrasi persiapan karier bersama Langkah Karier"
              width={1100}
              height={825}
              sizes="(max-width: 900px) 90vw, 48vw"
              priority
              unoptimized
              className={`${s.heroImage} hidden halloween:block`}
            />

            <span
              className={s.smallStar}
              aria-hidden="true"
            >
              <Sparkle size={24} />
            </span>
          </div>
        </div>
      </section>

      <section
        className={s.previewSection}
        aria-label="Pratinjau dashboard dalam laptop"
      >
        <div className={`${s.container} ${s.previewWrap}`}>
          <Note className={s.laptopNote}>
            ruang kecil untuk
            <br />
            rencana besarmu.
            <DoodleArrow />
          </Note>

          <LaptopScrollReveal>
            <LaptopPreview />
          </LaptopScrollReveal>

          <div className={s.previewCaption}>
            <span className={s.captionLine} />

            <p>
              Dari cek CV sampai pantau lamaran.
              <br />
              <strong>Semua dalam satu dashboard.</strong>
            </p>

            <span className={s.captionLine} />
          </div>
        </div>
      </section>

      <section
        id="fitur"
        className={s.featureSection}
      >
        <div className={s.container}>
          <Heading description="Fitur untuk mengevaluasi CV, membuat CV profesional, berlatih tes, dan mengelola lamaran.">
            Fitur <mark className={s.greenMark}>Utama</mark>{' '}
            Langkah Karier
          </Heading>

          <div className={s.featureGrid}>
            {features.map((feature, index) => (
              <article
                key={feature.title}
                className={`${s.feature} ${s[feature.color]}`}
              >
                <div className={s.featureArt}>
                  <span className={`icon-tile ${s.featureIcon}`}><feature.icon size={38} aria-hidden="true" className="icon-art" /></span>

                  <span className={s.featureNumber}>
                    0{index + 1}
                  </span>
                </div>

                <p className={s.featureDetail}>
                  {feature.detail}
                </p>

                <h3>{feature.title}</h3>

                <p>{feature.description}</p>

                <Link
                  href={feature.href}
                  className={s.textLink}
                >
                  {feature.linkLabel} <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>

          <Note className={s.featureNote}>
            potensimu layak terlihat.
            <svg
              viewBox="0 0 270 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 12Q126 0 265 8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </Note>
        </div>
      </section>

      <section
        id="cara-kerja"
        className={s.stepsSection}
      >
        <div className={s.container}>
          <Heading description="Mulai dalam 4 langkah mudah. Dari unggah CV hingga pantau semua lamaranmu.">
            Cara <mark className={s.blueMark}>Kerja</mark>{' '}
            Langkah Karier
          </Heading>

          <div className={s.steps}>
            {steps.map((step, index) => (
              <article
                key={step.title}
                className={s.step}
              >
                <div className={s.stepVisual}>
                  <span className={s.stepNumber}>
                    0{index + 1}
                  </span>

                  <span className={`icon-tile ${s.stepIcon}`}><step.icon size={40} aria-hidden="true" className="icon-art" /></span>
                </div>

                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>

          <Note className={s.stepsNote}>
            satu per satu, kamu pasti bisa.
            <DoodleArrow />
          </Note>
        </div>
      </section>

      <section
        id="harga"
        className={s.priceSection}
      >
        <div className={s.container}>
          <Heading description="Dukung pengembangan Langkah Karier dengan cara yang paling cocok buatmu.">
            Pilih Cara Kamu{' '}
            <mark className={s.greenMark}>
              Berkontribusi
            </mark>
          </Heading>

          <div className={s.goPlansGrid}>
            {resolvedPlans.map(({ plan, pricing, perDay, savings }) => {
              const isPopular = plan.badge === 'popular'
              const isBestValue = plan.badge === 'best_value'
              return (
                <article
                  key={plan.code}
                  className={`${s.contribution} ${isPopular ? s.goCardPopular : isBestValue ? s.goCardBest : s.paidContribution}`}
                >
                  <div className={s.goCardHeader}>
                    <p className={s.overline}>{plan.days} HARI</p>
                    {isPopular && <span className={s.goBadgePopular}>Paling populer</span>}
                    {isBestValue && <span className={s.goBadgeBest}>Paling hemat</span>}
                  </div>

                  <h3>{plan.name}</h3>

                  {pricing.promoActive && pricing.promoEndsAt && (
                    <p className={s.goPromoNote}>
                      {pricing.promoLabel} · hingga {promoEndFormatter.format(pricing.promoEndsAt)} WIB
                    </p>
                  )}

                  <div className={s.contributionPrice}>
                    {pricing.promoActive && (
                      <div className="flex items-center gap-2">
                        <del className={s.goNormalPrice}>{formatRupiah(pricing.normalPrice)}</del>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Hemat {Math.round(((pricing.normalPrice - pricing.price) / pricing.normalPrice) * 100)}%
                        </span>
                      </div>
                    )}
                    {formatRupiah(pricing.price)}
                    <span>/ {plan.days} hari</span>
                  </div>

                  <p className={s.goPerDay}>
                    {perDay < 1_000
                      ? `${formatRupiah(perDay)}/hari · kurang dari ${formatRupiah(1_000)}/hari`
                      : `${formatRupiah(perDay)}/hari`}
                  </p>
                  {savings > 0 && (
                    <p className={s.goSavings}>
                      {Math.round(plan.days / 30) > 1
                        ? `Hemat ${formatRupiah(savings)} dibanding ${Math.round(plan.days / 30)}× 30 hari`
                        : `Hemat ${formatRupiah(savings)} dari harga normal`}
                    </p>
                  )}

                  <ul className={s.goFeatureList}>
                    <li>
                      <Check size={14} aria-hidden="true" />
                      {plan.maxGenerations} proses AI mode normal ({dailyLimit}/hari), lalu {limitedDailyLimit}/hari
                    </li>
                    <li>
                      <Check size={14} aria-hidden="true" />
                      Semua modul Tryout Premium selama {plan.days} hari
                    </li>
                    {plan.bonusCredits > 0 && (
                      <li>
                        <Check size={14} aria-hidden="true" />
                        Termasuk {plan.bonusCredits} Kredit (senilai {formatRupiah(plan.bonusCredits * 1000)})
                      </li>
                    )}
                    <li>
                      <Check size={14} aria-hidden="true" />
                      Tidak diperpanjang otomatis
                    </li>
                  </ul>

                  <Link
                    href={paidUrl}
                    className={`${s.primary} ${s.goCtaButton}`}
                  >
                    Aktifkan Langkah Go <ArrowRight size={17} />
                  </Link>
                </article>
              )
            })}
          </div>

          <article
            className={`${s.contribution} ${s.shareContribution} ${s.shareWide}`}
          >
            <div className={s.shareWideCopy}>
              <p className={s.overline}>
                LEWAT PROMOSI · OPSIONAL
              </p>

              <h3>
                Bagikan promosi, dapatkan bonus kredit
              </h3>

              <p className={s.contributionDescription}>
                Bantu lebih banyak pencari kerja mengenal Langkah Karier dengan membagikan promosi kami dan klaim bonus Kredit setelah disetujui admin.
              </p>

              <Link
                href={shareUrl}
                className={`${s.primary} ${s.greenButton}`}
              >
                Klaim Bonus Kredit <ArrowRight size={17} />
              </Link>
            </div>

            <Image
              src="/images/illustrations/career-share-soft.webp"
              alt=""
              width={240}
              height={240}
              sizes="(max-width: 480px) 130px, 190px"
              unoptimized
              className={`${s.contributionImage} halloween:hidden!`}
            />
            <Image
              src="/images/illustrations/halloween/career-credits.webp"
              alt=""
              width={240}
              height={240}
              sizes="(max-width: 480px) 130px, 190px"
              unoptimized
              className={`${s.contributionImage} hidden halloween:block`}
            />
          </article>

          <Note className={s.contributionNote}>
            dua cara, sama-sama berarti.
            <DoodleArrow />
          </Note>
        </div>
      </section>

      <section
        id="tentang"
        className={s.aboutSection}
        aria-labelledby="about-title"
      >
        <div className={s.container}>
          <div className={s.aboutPanel}>
            <div className={s.aboutIntro}>
              <p className={s.overline}>
                <span /> TENTANG LANGKAH KARIER
              </p>

              <h2 id="about-title">
                Apa itu <span>Langkah Karier?</span>
                <small>Platform Karier AI dalam Satu Tempat</small>
              </h2>

              <p className={s.aboutDescription}>
                Langkah Karier adalah platform karier berbasis AI yang
                membantu pencari kerja mempersiapkan perjalanan karier
                dalam satu tempat. Mulai dari menganalisis dan membuat
                CV, berlatih tryout seleksi kerja, hingga mencatat serta
                memantau proses lamaran agar lebih terarah, praktis,
                dan mudah dikelola.
              </p>

              <div className={s.aboutVisual}>
                <span
                  className={s.aboutVisualOrb}
                  aria-hidden="true"
                />

                <Image
                  src="/images/illustrations/career-analysis-soft.webp"
                  alt="Ilustrasi pencari kerja menyiapkan CV bersama Langkah Karier"
                  width={1000}
                  height={865}
                  sizes="(max-width: 760px) 70vw, 390px"
                  unoptimized
                  className="halloween:hidden!"
                />
                <Image
                  src="/images/illustrations/halloween/career-analysis.webp"
                  alt="Ilustrasi pencari kerja menyiapkan CV bersama Langkah Karier"
                  width={1000}
                  height={865}
                  sizes="(max-width: 760px) 70vw, 390px"
                  unoptimized
                  className="hidden halloween:block"
                />
              </div>
            </div>

            <div className={s.platformFeatureGrid}>
              {platformFeatures.map((feature) => {
                const Icon = feature.icon

                return (
                  <Link
                    key={feature.title}
                    href={feature.href}
                    className={`${s.platformCard} ${s[feature.color]}`}
                  >
                    <span className={`icon-tile ${s.platformCardIcon}`}>
                      <Icon size={27} className="icon-art" />
                    </span>

                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>

                    <span
                      className={s.platformCardArrow}
                      aria-hidden="true"
                    >
                      <ArrowRight size={19} />
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section
        id="faq"
        className={s.faqSection}
      >
        <div className={`${s.container} ${s.faqLayout}`}>
          <div className={s.faqIntro}>
            <p className={s.overline}>
              <span /> PERTANYAAN YANG SERING DITANYAKAN
            </p>

            <h2>
              Masih ada
              <br />
              <mark className={s.yellowMark}>
                pertanyaan?
              </mark>
            </h2>

            <p>
              Kenalan lebih dekat dengan Langkah Karier sebelum kamu
              mulai.
            </p>

            <Note className={s.faqNote}>
              penasaran itu
              <br />
              awal yang baik.
              <DoodleArrow />
            </Note>
          </div>

          <div>
            {faqItems.map((item) => (
              <details
                key={item.question}
                className={s.faq}
              >
                <summary>
                  {item.question}
                  <ChevronDown size={19} />
                </summary>

                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={s.ctaSection}>
        <div className={`${s.container} ${s.cta}`}>
          <Image
            src="/images/illustrations/career-builder-soft.webp"
            alt=""
            width={290}
            height={290}
            unoptimized
            className={`${s.ctaImage} halloween:hidden!`}
          />
          <Image
            src="/images/illustrations/halloween/career-builder.webp"
            alt=""
            width={290}
            height={290}
            unoptimized
            className={`${s.ctaImage} hidden halloween:block`}
          />

          <div className={s.ctaCopy}>
            <h2>
              Langkah berikutnya
              <br />
              dimulai dari kamu.
            </h2>

            <p>
              Perbaiki CV, temukan peluang, dan pantau perjalanan
              lamaranmu bersama Langkah Karier.
            </p>

            <Link
              href={startUrl}
              className={s.whiteButton}
            >
              Yuk, Mulai Sekarang <ArrowRight size={18} />
            </Link>
          </div>

          <Note className={s.ctaNote}>
            Karier yang
            <br />
            lebih baik,
            <br />
            dimulai hari ini.
            <DoodleArrow />
          </Note>
        </div>
      </section>

      <section id="kontak" className={s.supportSection} aria-label="Kontak support">
        <div className={s.container}>
          <p className={s.overline}>
            <span /> KONTAK &amp; SUPPORT
          </p>
          <h2>Ada pertanyaan? Hubungi kami langsung.</h2>
          <p className={s.supportIntro}>
            Tim Langkah Karier siap membantu — mulai dari pemakaian platform,
            pembayaran, sampai kendala akun.
          </p>
          <div className={s.supportGrid}>
            <div className={s.supportCard}>
              <span className={s.supportIcon}><Mail /></span>
              <div>
                <h3>Email Support</h3>
                <p>Sampaikan kendala atau pertanyaanmu secara tertulis.</p>
                <a href={supportEmailHref}>{supportEmail}</a>
              </div>
            </div>
            <div className={s.supportCard}>
              <span className={s.supportIcon}><Phone /></span>
              <div>
                <h3>Telepon / WhatsApp</h3>
                <p>Hubungi langsung untuk kendala yang lebih mendesak.</p>
                <a href={supportPhoneHref}>{supportPhoneDisplay}</a>
              </div>
            </div>
            <div className={s.supportCard}>
              <span className={s.supportIcon}><MapPin /></span>
              <div>
                <h3>Alamat Usaha</h3>
                <p>{supportAddress}</p>
              </div>
            </div>
          </div>

          <div className={s.complaintBanner}>
            <div className={s.complaintCopy}>
              <span className={s.supportIcon} aria-hidden="true">
                <ClipboardList />
              </span>
              <div>
                <h3>Ada pengaduan atau kendala teknis?</h3>
                <p>
                  Sampaikan laporan terkait akun, pembayaran, atau gangguan fitur melalui
                  form online resmi kami.
                </p>
              </div>
            </div>
            <a
              href={complaintFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${s.primary} ${s.complaintButton}`}
            >
              <ClipboardList size={18} aria-hidden="true" />
              Form Pengaduan dan Kendala
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
