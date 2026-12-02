import { BatIcon, SpiderWebIcon } from '@/components/ui/halloween-icons'
import { cn } from '@/lib/utils'

/**
 * Dekorasi Halloween untuk banner. Hanya tampil di tema Halloween
 * (`hidden halloween:block`), tidak bisa diklik, dan disembunyikan dari pembaca layar.
 * Animasi kelelawar mati otomatis saat `prefers-reduced-motion: reduce` (lihat globals.css).
 */
export function HalloweenBannerDecor({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 hidden halloween:block', className)}>
      <span className="lk-moon right-5 top-3 h-12 w-12 opacity-90" />
      <BatIcon className="lk-bat absolute right-[310px] top-5 hidden h-6 w-6 text-brand-300 xl:block" />
      <BatIcon className="lk-bat lk-bat--slow absolute bottom-5 right-[372px] hidden h-4 w-4 text-accent-witch xl:block" />
      <SpiderWebIcon className="absolute left-0 top-0 h-14 w-14 -translate-x-1/4 -translate-y-1/4 text-brand-300 opacity-25" />
    </div>
  )
}

/** Jaring laba-laba tipis di sudut kartu. Induknya harus `relative overflow-hidden`. */
export function HalloweenWebCorner({ className }: { className?: string }) {
  return (
    <SpiderWebIcon
      aria-hidden="true"
      className={cn('pointer-events-none absolute right-0 top-0 hidden h-12 w-12 translate-x-1/4 -translate-y-1/4 text-brand-300 opacity-20 halloween:block', className)}
    />
  )
}
