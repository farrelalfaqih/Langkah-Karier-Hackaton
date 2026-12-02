'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { ThemeToggle } from '@/components/ui/theme-toggle'
import { MobileMenu } from './MobileMenu'

type AuthStatus = 'loading' | 'authenticated' | 'guest'

export function SiteHeaderActions() {
  const [status, setStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean }) => {
        setStatus(data.authenticated ? 'authenticated' : 'guest')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setStatus('guest')
      })

    return () => controller.abort()
  }, [])

  return (
    <>
      <div className="hidden shrink-0 items-center gap-3 lg:flex">
        <ThemeToggle />
        {status === 'authenticated' && (
          <Link
            href="/dashboard"
            className="site-header-button whitespace-nowrap"
          >
            Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {status === 'loading' && (
          <div
            aria-hidden="true"
            className="h-10 w-36 animate-pulse rounded-xl bg-slate-100"
          />
        )}
        {status === 'guest' && (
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

      <MobileMenu signedIn={status === 'authenticated'} />
    </>
  )
}
