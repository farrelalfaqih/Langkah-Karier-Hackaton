import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getCurrentUser } from '@/features/auth/server'
import { BrandLogo } from '@/components/ui/brand-logo'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { MobileMenu } from './MobileMenu'
import SectionLink from './SectionLink'

export async function SiteHeader() {
  const user = await getCurrentUser()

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

        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <ThemeToggle />
          {user ? (
            <Link
              href="/dashboard"
              className="site-header-button whitespace-nowrap"
            >
              Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login?next=/dashboard"
                className="site-nav-link whitespace-nowrap"
              >
                Masuk
              </Link>

              <Link
                href="/register?next=/dashboard/analisis-baru"
                className="site-header-button whitespace-nowrap"
              >
                Mulai Sekarang
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        <MobileMenu signedIn={Boolean(user)} />
      </nav>
    </header>
  )
}
