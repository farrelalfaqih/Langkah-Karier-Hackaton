import Image from 'next/image'
import type { ReactNode } from 'react'

import { getHalloweenIllustration } from './halloween-assets'
import { cn } from '@/lib/utils'

interface DashboardHeroProps {
  /** Ikon kecil di samping kiri label eyebrow (mis. h-4 w-4). */
  eyebrowIcon?: ReactNode
  /** Label eyebrow di bagian atas kiri header (gaya uppercase konsisten). */
  eyebrow: ReactNode
  /** Badge kecil opsional di samping eyebrow. */
  eyebrowBadge?: ReactNode
  title: ReactNode
  description: ReactNode
  /** Quote singkat di sisi kanan header untuk layar xl ke atas. */
  quote?: string
  illustration: {
    src: string
    halloweenSrc?: string
    alt?: string
    width?: number
    height?: number
  }
  /** Konten tambahan (mis. tombol CTA, highlight singkat, atau badge status). */
  children?: ReactNode
  className?: string
  ariaLabel?: string
}

/**
 * Header seragam untuk halaman di dalam Dashboard Langkah Karier,
 * mengikuti format banner pada Dashboard utama dan Paket & Kredit.
 */
export function DashboardHero({
  eyebrowIcon,
  eyebrow,
  eyebrowBadge,
  title,
  description,
  quote,
  illustration,
  children,
  className,
  ariaLabel,
}: DashboardHeroProps) {
  const halloweenSrc = illustration.halloweenSrc ?? getHalloweenIllustration(illustration.src)
  const imageClass = 'pointer-events-none absolute inset-y-0 right-3 hidden h-full w-[250px] select-none object-contain py-2 lg:block'
  return (
    <header
      aria-label={ariaLabel}
      className={cn(
        'dash-hero relative min-h-[160px] overflow-hidden rounded-[20px] border px-6 py-6 sm:px-7 lg:pr-[310px] xl:pr-[460px]',
        className,
      )}
    >
      <div className="relative z-10 max-w-[680px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] text-brand-600">
            {eyebrowIcon}
            <span>{eyebrow}</span>
          </p>
          {eyebrowBadge}
        </div>
        <h1 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-tight text-heading sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-xs leading-5 text-muted sm:text-sm sm:leading-6">
          {description}
        </p>
        {children}
      </div>

      {quote && (
        <p className="dashboard-handwriting absolute right-[275px] top-7 z-10 hidden max-w-[155px] -rotate-6 text-center text-base leading-5 text-brand-700 xl:block">
          {quote}
        </p>
      )}

      <Image
        src={illustration.src}
        alt={illustration.alt ?? ''}
        width={illustration.width ?? 960}
        height={illustration.height ?? 640}
        priority
        unoptimized
        className={cn(imageClass, halloweenSrc && 'halloween:hidden!')}
      />
      {halloweenSrc ? (
        <Image
          src={halloweenSrc}
          alt={illustration.alt ?? ''}
          width={illustration.width ?? 960}
          height={illustration.height ?? 640}
          priority
          unoptimized
          className={cn(imageClass, 'lg:hidden halloween:lg:block')}
        />
      ) : null}
    </header>
  )
}
