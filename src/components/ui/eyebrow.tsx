import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type EyebrowProps = HTMLAttributes<HTMLParagraphElement> & {
  icon?: ReactNode
  treatment?: 'plain' | 'pill'
}

export function Eyebrow({
  icon,
  treatment = 'plain',
  className,
  children,
  ...props
}: EyebrowProps) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.16em] text-brand-600',
        treatment === 'pill' && 'rounded-full border border-brand-100 bg-brand-50 px-3.5 py-2 normal-case tracking-normal',
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </p>
  )
}
