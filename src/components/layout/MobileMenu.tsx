'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { Menu } from 'lucide-react'
import SectionLink from './SectionLink'

export function MobileMenu({ signedIn }: { signedIn: boolean }) {
  const menuRef = useRef<HTMLDetailsElement>(null)

  const closeMenu = () => {
    menuRef.current?.removeAttribute('open')
  }

  return (
    <details
      ref={menuRef}
      className="site-mobile-menu relative lg:hidden"
    >
      <summary
        aria-label="Buka menu navigasi"
        className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-[color:var(--hx-dce8fa)] text-[color:var(--hx-143562)]"
      >
        <Menu className="h-5 w-5" />
      </summary>

      <div className="absolute right-0 top-12 z-50 flex w-56 flex-col gap-1 rounded-2xl border border-[color:var(--hx-dce8fa)] bg-white p-3 shadow-xl">

        <SectionLink
          sectionId="beranda"
          onClick={closeMenu}
          className="site-mobile-link"
        >
          Beranda
        </SectionLink>

        <Link href="/tryout" onClick={closeMenu} className="site-mobile-link">
          Tryout & Psikotes
        </Link>

        <Link href="/bootcamp" onClick={closeMenu} className="site-mobile-link">
          Bootcamp & Pelatihan
        </Link>

        <Link
          href="/blog"
          onClick={closeMenu}
          className="site-mobile-link"
        >
          Blog & Panduan
        </Link>

        <div className="my-1 border-t border-[color:var(--hx-edf2fa)]" />

        {signedIn ? (
          <>
            <Link
              href="/dashboard"
              onClick={closeMenu}
              className="site-mobile-link"
            >
              Dashboard
            </Link>

            <form
              action="/auth/signout"
              method="post"
            >
              <button
                type="submit"
                className="site-mobile-link w-full text-left"
              >
                Keluar
              </button>
            </form>
          </>
        ) : (
          <>
            <Link
              href="/login?next=/dashboard"
              onClick={closeMenu}
              className="site-mobile-link"
            >
              Masuk
            </Link>

            <Link
              href="/register?next=/dashboard/analisis-baru"
              onClick={closeMenu}
              className="site-mobile-link font-bold text-brand-600"
            >
              Mulai Sekarang
            </Link>
          </>
        )}
      </div>
    </details>
  )
}
