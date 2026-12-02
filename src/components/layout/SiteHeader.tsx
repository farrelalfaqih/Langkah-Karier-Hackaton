import Link from 'next/link'
import { BrandLogo } from '@/components/ui/brand-logo'
import { SiteHeaderActions } from './SiteHeaderActions'
import SectionLink from './SectionLink'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[color:var(--hx-edf2fa)] bg-white/95 backdrop-blur-md print:hidden">
      <nav
        className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-6 lg:px-12"
        aria-label="Navigasi utama"
      >
        <Link
          href="/"
          aria-label="Langkah Karier — Beranda"
          className="shrink-0"
        >
          <BrandLogo width={520} height={180} className="h-auto w-36" priority />
        </Link>

        <div className="hidden items-center gap-4 lg:flex xl:gap-5">
          <SectionLink
            sectionId="beranda"
            className="site-nav-link whitespace-nowrap"
          >
            Beranda
          </SectionLink>

          <Link href="/tryout" className="site-nav-link whitespace-nowrap">
            Tryout
          </Link>

          <Link href="/bootcamp" className="site-nav-link whitespace-nowrap">
            Bootcamp
          </Link>

          <Link
            href="/blog"
            className="site-nav-link whitespace-nowrap"
          >
            Blog
          </Link>
        </div>

        <SiteHeaderActions />
      </nav>
    </header>
  )
}
