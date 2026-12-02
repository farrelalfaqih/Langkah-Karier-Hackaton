import type { ReactNode } from 'react'
import type { GraphicIconComponent as LucideIcon } from '@/components/ui/illustrated-icons'
import { ArrowRight } from 'lucide-react'
import { CheckCircle2 } from '@/components/ui/illustrated-icons'
import { buttonVariants, Eyebrow, PageContainer, PageHero } from '@/components/ui'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type FeatureItem = {
  title: string
  description: string
  icon: LucideIcon
}

type StepItem = {
  title: string
  description: string
}

type FaqItem = {
  question: string
  answer: string
}

type FeatureLandingProps = {
  eyebrow: string
  title: string
  description: string
  ctaLabel: string
  ctaHref: string
  secondaryLabel: string
  secondaryHref: string
  benefits: FeatureItem[]
  steps: StepItem[]
  highlights: string[]
  faqItems: FaqItem[]
  path: string
  benefitsTitle?: string
  stepsTitle?: string
  showcase?: ReactNode
  relatedLinks?: Array<{
    label: string
    href: string
    description: string
  }>
}

const siteUrl = 'https://langkahkarier.biz.id'
const featureIllustrations: Record<string, string> = {
  '/analisis-cv': 'career-analysis-soft',
  '/buat-cv': 'career-builder-soft',
  '/tracker-lamaran': 'career-applications-soft',
}

export function FeatureLanding({
  eyebrow,
  title,
  description,
  ctaLabel,
  ctaHref,
  secondaryLabel,
  secondaryHref,
  benefits,
  steps,
  highlights,
  faqItems,
  path,
  benefitsTitle = 'Persiapan karier yang lebih terarah',
  stepsTitle = 'Cara kerjanya',
  showcase,
  relatedLinks = [],
}: FeatureLandingProps) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Beranda',
            item: siteUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: title,
            item: `${siteUrl}${path}`,
          },
        ],
      },
      {
        '@type': 'WebPage',
        '@id': `${siteUrl}${path}#webpage`,
        url: `${siteUrl}${path}`,
        name: title,
        description,
        isPartOf: { '@id': `${siteUrl}/#website` },
        about: { '@id': `${siteUrl}/#organization` },
        inLanguage: 'id-ID',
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
    <div className="bg-white text-[color:var(--hx-091b4a)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <section className="py-10 sm:py-14 lg:py-16">
        <PageContainer>
          <PageHero
            eyebrow={eyebrow}
            title={title}
            description={description}
            illustration={{
              src: `/images/illustrations/${featureIllustrations[path] ?? 'dashboard-welcome-soft'}.webp`,
            }}
            priorityImage
            actions={(
              <>
                <Link href={ctaHref} className={cn(buttonVariants({ size: 'lg' }), 'font-bold')}>
                  {ctaLabel} <ArrowRight size={18} />
                </Link>
                <Link href={secondaryHref} className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'font-bold')}>
                  {secondaryLabel}
                </Link>
              </>
            )}
          />

          <div className="career-panel mt-5 p-7 sm:p-9">
            <Eyebrow>Yang kamu dapatkan</Eyebrow>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {highlights.map((highlight) => (
                <li key={highlight} className="flex gap-3 text-base leading-7 text-body">
                  <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-positive" />
                  {highlight}
                </li>
              ))}
            </ul>
          </div>
        </PageContainer>
      </section>

      {showcase}

      <section className="py-18 lg:py-24">
        <PageContainer>
          <div className="max-w-3xl">
            <Eyebrow>Manfaat utama</Eyebrow>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">
              {benefitsTitle}
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {benefits.map((benefit) => {
              const Icon = benefit.icon
              return (
                <article
                  key={benefit.title}
                  className="career-panel p-7"
                >
                  <span className="icon-tile inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon size={24} className="icon-art" />
                  </span>
                  <h3 className="mt-5 text-xl font-bold">{benefit.title}</h3>
                  <p className="mt-3 leading-7 text-slate-600">
                    {benefit.description}
                  </p>
                </article>
              )
            })}
          </div>
        </PageContainer>
      </section>

      <section className="bg-page py-18 lg:py-24">
        <PageContainer>
          <h2 className="text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">
            {stepsTitle}
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <article
                key={step.title}
                className="rounded-2xl bg-white p-7 shadow-sm"
              >
                <span className="text-sm font-extrabold text-brand-600">
                  LANGKAH {index + 1}
                </span>
                <h3 className="mt-3 text-xl font-bold">{step.title}</h3>
                <p className="mt-3 leading-7 text-slate-600">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </PageContainer>
      </section>

      {relatedLinks.length > 0 ? (
        <section className="py-18 lg:py-24">
          <PageContainer>
            <Eyebrow>Panduan terkait</Eyebrow>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">
              Pelajari topik ini lebih lanjut
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {relatedLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="career-panel group p-6 transition hover:-translate-y-1 hover:border-brand-300"
                >
                  <h3 className="flex items-center justify-between gap-3 text-lg font-bold">
                    {item.label}
                    <ArrowRight className="h-5 w-5 text-brand-600 transition group-hover:translate-x-1" />
                  </h3>
                  <p className="mt-3 leading-7 text-slate-600">{item.description}</p>
                </Link>
              ))}
            </div>
          </PageContainer>
        </section>
      ) : null}

      <section className="py-18 lg:py-24">
        <PageContainer>
          <div className="mx-auto max-w-4xl">
            <h2 className="text-3xl font-extrabold tracking-[-.025em] sm:text-4xl">
              Pertanyaan yang sering ditanyakan
            </h2>
            <div className="mt-8 space-y-3">
              {faqItems.map((item) => (
                <details
                  key={item.question}
                  className="group rounded-2xl border border-line bg-white p-5"
                >
                  <summary className="cursor-pointer list-none pr-6 font-bold text-heading">
                    {item.question}
                  </summary>
                  <p className="mt-3 leading-7 text-muted">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </PageContainer>
      </section>

      <section className="pb-20 lg:pb-28">
        <PageContainer>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[20px] bg-brand-900 p-8 text-white sm:p-12 md:flex-row md:items-center">
            <div>
              <h2 className="text-3xl font-extrabold tracking-[-.025em]">
                Siap melangkah lebih terarah?
              </h2>
              <p className="mt-3 max-w-2xl text-blue-100">
                Buat akun untuk menggunakan fitur dan menyimpan progresmu.
              </p>
            </div>
            <Link
              href={ctaHref}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3.5 font-bold text-brand-900"
            >
              {ctaLabel} <ArrowRight size={18} />
            </Link>
          </div>
        </PageContainer>
      </section>
    </div>
  )
}
