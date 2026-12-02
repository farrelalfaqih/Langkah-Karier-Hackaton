import Image from 'next/image'
import type { ReactNode } from 'react'

import { getHalloweenIllustration } from '@/components/dashboard/halloween-assets'
import { cn } from '@/lib/utils'

const assets = {
  analysis: 'career-analysis-soft', builder: 'career-builder-soft',
  security: 'career-security-soft', applications: 'career-applications-soft',
  admin: 'career-admin-soft', credits: 'career-credits-soft',
}

export function CareerBanner({ title, description, kind, children }: {
  title: string; description: string; kind: keyof typeof assets; children?: ReactNode
}) {
  const lightSrc = `/images/illustrations/${assets[kind]}.webp`
  const halloweenSrc = getHalloweenIllustration(lightSrc)
  const imageClass = 'relative z-10 mx-auto mt-4 h-32 w-full max-w-xs object-contain lg:absolute lg:inset-y-0 lg:right-5 lg:mt-0 lg:h-full lg:w-64'
  return <section className="career-banner relative flex flex-col overflow-hidden border p-6 sm:p-8 lg:min-h-44 lg:justify-center lg:pr-80">
    <div className="relative z-10"><h1 className="text-3xl font-extrabold tracking-tight text-[color:var(--hx-091b4a)]">{title}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[color:var(--hx-607ca7)]">{description}</p>{children}</div>
    <Image src={lightSrc} alt="" width={960} height={640} unoptimized className={cn(imageClass, halloweenSrc && 'halloween:hidden!')} />
    {halloweenSrc ? <Image src={halloweenSrc} alt="" width={960} height={640} unoptimized className={cn(imageClass, 'hidden halloween:block')} /> : null}
  </section>
}
