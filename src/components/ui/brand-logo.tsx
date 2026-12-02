import Image from 'next/image'

import { cn } from '@/lib/utils'

interface BrandLogoProps {
  width?: number
  height?: number
  className?: string
  priority?: boolean
  alt?: string
}

/**
 * Logo Langkah Karier yang otomatis beralih antara varian teks gelap (tema terang)
 * dan varian teks putih bersih (tema Halloween) tanpa filter invert CSS.
 */
export function BrandLogo({
  width = 520,
  height = 180,
  className = 'h-auto w-36',
  priority = false,
  alt = 'Langkah Karier',
}: BrandLogoProps) {
  return (
    <>
      <Image
        src="/images/brand/logo-langkah-karier.svg"
        alt={alt}
        width={width}
        height={height}
        className={cn(className, 'halloween:hidden!')}
        priority={priority}
        unoptimized
      />
      <Image
        src="/images/brand/logo-langkah-karier-halloween.svg"
        alt={alt}
        width={width}
        height={height}
        className={cn(className, 'hidden halloween:block')}
        priority={priority}
        unoptimized
      />
    </>
  )
}
