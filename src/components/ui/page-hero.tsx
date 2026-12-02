import Image from 'next/image'
import type { ReactNode } from 'react'

import { getHalloweenIllustration } from '@/components/dashboard/halloween-assets'
import { cn } from '@/lib/utils'
import { Eyebrow } from './eyebrow'

type PageHeroProps = {
  eyebrow: ReactNode
  eyebrowIcon?: ReactNode
  title: ReactNode
  description: ReactNode
  illustration?: {
    src: string
    alt?: string
    width?: number
    height?: number
  }
  actions?: ReactNode
  children?: ReactNode
  className?: string
  contentClassName?: string
  compact?: boolean
  priorityImage?: boolean
}

export function PageHero({
  eyebrow,
  eyebrowIcon,
  title,
  description,
  illustration,
  actions,
  children,
  className,
  contentClassName,
  compact = false,
  priorityImage = false,
}: PageHeroProps) {
  const halloweenSrc = illustration ? getHalloweenIllustration(illustration.src) : undefined
  const imageClass = 'pointer-events-none absolute -bottom-16 right-0 hidden h-[310px] w-[42%] object-contain lg:block'
  return (
    <header
      className={cn(
        'career-banner relative overflow-hidden px-7 py-10 sm:px-10',
        compact ? 'lg:min-h-[230px] lg:px-12 lg:py-10' : 'lg:min-h-[300px] lg:px-12 lg:py-12',
        illustration && 'lg:pr-[43%]',
        className,
      )}
    >
      <div className={cn('relative z-10 max-w-2xl', contentClassName)}>
        <Eyebrow treatment="pill" icon={eyebrowIcon}>{eyebrow}</Eyebrow>
        <h1 className={cn('mt-5 font-extrabold leading-[1.1] tracking-[-.04em] text-heading', compact ? 'text-4xl sm:text-5xl' : 'text-4xl sm:text-5xl lg:text-6xl')}>
          {title}
        </h1>
        <div className="mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
          {description}
        </div>
        {actions ? <div className="mt-7 flex flex-wrap gap-3">{actions}</div> : null}
        {children}
      </div>
      {illustration ? (
        <>
          <Image
            src={illustration.src}
            alt={illustration.alt ?? ''}
            width={illustration.width ?? 960}
            height={illustration.height ?? 640}
            priority={priorityImage}
            unoptimized
            className={cn(imageClass, halloweenSrc && 'halloween:hidden!')}
          />
          {halloweenSrc ? (
            <Image
              src={halloweenSrc}
              alt={illustration.alt ?? ''}
              width={illustration.width ?? 960}
              height={illustration.height ?? 640}
              priority={priorityImage}
              unoptimized
              className={cn(imageClass, 'lg:hidden halloween:lg:block')}
            />
          ) : null}
        </>
      ) : null}
    </header>
  )
}
