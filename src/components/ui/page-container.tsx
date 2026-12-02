import type { ComponentPropsWithoutRef, ElementType } from 'react'

import { cn } from '@/lib/utils'

type PageContainerWidth = 'default' | 'wide' | 'full'

const widths: Record<PageContainerWidth, string> = {
  default: 'max-w-[1184px]',
  wide: 'max-w-[1280px]',
  full: 'max-w-[1440px]',
}

type PageContainerProps<T extends ElementType = 'div'> = {
  as?: T
  width?: PageContainerWidth
} & Omit<ComponentPropsWithoutRef<T>, 'as'>

export function PageContainer<T extends ElementType = 'div'>({
  as,
  width = 'default',
  className,
  ...props
}: PageContainerProps<T>) {
  const Component = as ?? 'div'

  return (
    <Component
      className={cn('mx-auto w-full px-5 sm:px-6 lg:px-0', widths[width], className)}
      {...props}
    />
  )
}
