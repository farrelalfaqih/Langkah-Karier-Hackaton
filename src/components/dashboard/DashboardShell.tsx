'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ActivityIcon, BookOpenTextIcon, BookOpenCheckIcon, BriefcaseBusinessIcon, CalendarCheckIcon, ChevronDownIcon, FilePenLineIcon, FileTextIcon, GraduationCapIcon, HomeIcon, LogOutIcon, MenuIcon, MonitorPlayIcon, ShieldCheckIcon, TicketPercentIcon, UserRoundIcon, WalletCardsIcon, XIcon } from 'lucide-react'
import * as React from 'react'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { isFeatureEnabled, type FeatureKey } from '@/lib/features'
import { cn } from '@/lib/utils'

interface DashboardShellProps {
  children: React.ReactNode
  email: string | null
  fullName?: string | null
  isAdmin: boolean
  plan?: {
    tier: 'free' | 'pro'
    name: string
    remainingGenerations: number
    maxGenerations: number
    aiMode: 'normal' | 'limited'
    remainingToday: number
    limitedDailyLimit: number
    creditBalance: number
    validUntil: string | null
    price: number
    durationDays: number
    bonusCredits: number
  }
}

const allPrimaryItems: Array<{
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  aliases?: string[]
  exact?: boolean
  feature?: FeatureKey
}> = [
  { href: '/dashboard', label: 'Dashboard', icon: HomeIcon, exact: true },
  { href: '/dashboard/riwayat', label: 'Analisis CV', icon: FileTextIcon, aliases: ['/dashboard/analisis', '/dashboard/analisis-baru'], feature: 'analysis' },
  { href: '/dashboard/buat-cv', label: 'CV Saya', icon: FilePenLineIcon, feature: 'resumeBuilder' },
  { href: '/dashboard/kelas', label: 'Kelas Persiapan', icon: MonitorPlayIcon, feature: 'learning' },
  { href: '/dashboard/tryout', label: 'Tryout & Psikotes', icon: BookOpenCheckIcon, feature: 'tryouts' },
  { href: '/dashboard/bootcamp', label: 'Bootcamp & Pelatihan', icon: GraduationCapIcon, feature: 'training' },
  { href: '/dashboard/lamaran', label: 'Tracker Lamaran', icon: CalendarCheckIcon, feature: 'jobApplications' },
  { href: '/dashboard/saldo', label: 'Paket & Kredit', icon: WalletCardsIcon, feature: 'wallet' },
]

const primaryItems = allPrimaryItems.filter((item) => !item.feature || isFeatureEnabled(item.feature))

function NavLink({ href, label, icon: Icon, aliases = [], exact = false, onClick }: {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  aliases?: string[]
  exact?: boolean
  onClick?: () => void
}) {
  const pathname = usePathname()
  const matchesPath = (candidate: string) => pathname === candidate || pathname.startsWith(`${candidate}/`)
  const active = exact ? pathname === href : matchesPath(href) || aliases.some(matchesPath)

  return (
    <Link href={href} onClick={onClick} aria-current={active ? 'page' : undefined}
      className={cn('flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-colors',
        active ? 'bg-brand-50 font-semibold text-brand-700' : 'text-body hover:bg-page hover:text-brand-700')}>
      <Icon className={cn('h-5 w-5 shrink-0', active ? 'text-brand-700' : 'text-muted')} />
      {label}
    </Link>
  )
}

export function DashboardShell({ children, email, fullName, isAdmin }: DashboardShellProps) {
  const [open, setOpen] = React.useState(false)
  const drawerRef = React.useRef<HTMLElement>(null)
  const pathname = usePathname() ?? '/'
  const username = fullName?.trim() || email?.split('@')[0] || 'Pengguna'
  const sectionTitle = pathname === '/dashboard'
    ? 'Dashboard'
    : pathname.startsWith('/dashboard/profil')
      ? 'Profil Saya'
    : pathname.startsWith('/dashboard/admin')
      ? 'Admin Workspace'
    : pathname.startsWith('/dashboard/buat-cv')
      ? 'CV Saya'
    : pathname.startsWith('/dashboard/lamaran')
      ? 'Tracker Lamaran'
    : pathname.startsWith('/dashboard/lowongan')
      ? 'Lowongan Kerja'
    : pathname.startsWith('/dashboard/tryout')
      ? 'Tryout & Psikotes'
    : pathname.startsWith('/dashboard/kelas')
      ? 'Kelas Persiapan'
    : pathname.startsWith('/dashboard/bootcamp') || pathname.startsWith('/bootcamp')
      ? 'Bootcamp & Pelatihan'
    : pathname.startsWith('/dashboard/saldo')
      ? 'Paket & Kredit'
      : 'Analisis CV'
  const isNewAnalysisPage = pathname === '/dashboard/analisis-baru'
  const isResumeBuilderPage = pathname.startsWith('/dashboard/buat-cv')

  React.useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    const focusables = () => Array.from(drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary') ?? []).filter(element => element.offsetParent !== null)
    focusables()[0]?.focus()
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
      if (event.key === 'Tab') {
        const elements = focusables()
        const first = elements[0], last = elements[elements.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    const desktop = window.matchMedia('(min-width: 1024px)')
    const onResize = () => { if (desktop.matches) setOpen(false) }
    desktop.addEventListener('change', onResize)
    document.addEventListener('keydown', close)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', close)
      desktop.removeEventListener('change', onResize)
      previousFocus?.focus()
    }
  }, [open])

  const sidebar = (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-[66px] shrink-0 items-center border-b border-line px-6">
        <Link href="/" onClick={() => setOpen(false)} aria-label="Langkah Karier, kembali ke halaman utama">
          <Image src="/images/brand/logo-langkah-karier.svg" alt="Langkah Karier" width={140} height={48} className="h-auto w-[134px] halloween:hidden!" priority unoptimized />
          <Image src="/images/brand/logo-langkah-karier-halloween.svg" alt="Langkah Karier" width={140} height={48} className="hidden h-auto w-[134px] halloween:block" priority unoptimized />
        </Link>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5">
        <nav aria-label="Navigasi dashboard" className="space-y-1">
          {primaryItems.map((item) => <NavLink key={item.href} {...item} onClick={() => setOpen(false)} />)}
        </nav>
        <div className="mt-7 border-t border-line pt-6">
          <p className="mb-3 px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Akun</p>
          <nav aria-label="Navigasi akun" className="space-y-1">
            <NavLink href="/dashboard/profil" label="Profil Saya" icon={UserRoundIcon} onClick={() => setOpen(false)} />
          </nav>
        </div>
        {isAdmin && (
          <div className="mt-7 border-t border-line pt-6">
            <p className="mb-3 px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Admin</p>
            <nav aria-label="Navigasi admin" className="space-y-1">
              <NavLink href="/dashboard/admin" label="Dashboard Admin" icon={ActivityIcon} exact onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/pembayaran" label="Pusat Verifikasi" icon={ShieldCheckIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/voucher" label="Voucher & Kampanye" icon={TicketPercentIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/lowongan" label="Kelola Lowongan" icon={BriefcaseBusinessIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/training" label="Bootcamp & Pelatihan" icon={GraduationCapIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/blog" label="Blog & Artikel" icon={BookOpenTextIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/tryout" label="Tryout & Psikotes" icon={BookOpenCheckIcon} onClick={() => setOpen(false)} />
              <NavLink href="/dashboard/admin/kelas" label="Kelola Kelas" icon={MonitorPlayIcon} onClick={() => setOpen(false)} />
            </nav>
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-line px-5 py-3">
        <form action="/auth/signout" method="post">
          <button type="submit" className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-body transition-colors hover:bg-red-50 hover:text-red-700"><LogOutIcon className="h-5 w-5" />Keluar</button>
        </form>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-page text-heading">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-line lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button tabIndex={-1} className="absolute inset-0 bg-[var(--scrim)]" onClick={() => setOpen(false)} aria-label="Tutup menu" />
          <aside ref={drawerRef} role="dialog" aria-modal="true" aria-label="Navigasi dashboard" className="relative h-full w-[264px] border-r border-line shadow-xl">
            {sidebar}
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 rounded-lg p-2 text-muted hover:bg-page" aria-label="Tutup menu"><XIcon className="h-5 w-5" /></button>
          </aside>
        </div>
      )}
      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-30 flex h-[66px] items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-muted hover:bg-page lg:hidden" aria-label="Buka menu" aria-expanded={open}><MenuIcon className="h-5 w-5" /></button>
            <div className="min-w-0"><p className="truncate text-sm font-bold text-heading sm:text-base">{sectionTitle}</p>{(isNewAnalysisPage || isResumeBuilderPage) && <p className="hidden truncate text-[11px] text-muted sm:block">{isResumeBuilderPage ? 'Kelola, edit, dan buat CV profesional' : 'Analisis CV kamu, raih peluang yang lebih besar'}</p>}</div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-5">
            <ThemeToggle />
            <NotificationBell />
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 text-sm font-medium text-heading [&::-webkit-details-marker]:hidden">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-semibold text-white">{username.charAt(0).toUpperCase()}</span>
                <span className="hidden max-w-48 truncate text-xs font-semibold sm:block" title={username}>{username}</span>
                <ChevronDownIcon className="hidden h-4 w-4 text-muted sm:block" />
              </summary>
              <div className="absolute right-0 top-12 w-64 rounded-xl border border-line bg-surface p-2 shadow-lg">
                <p className="truncate px-3 py-2 text-xs text-muted">{email}</p>
                <Link href="/dashboard/profil" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-page"><UserRoundIcon className="h-4 w-4" />Profil Saya</Link>
                <Link href="/dashboard/saldo" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-page"><WalletCardsIcon className="h-4 w-4" />Paket &amp; Kredit</Link>
                <form action="/auth/signout" method="post" className="mt-1 border-t border-line pt-1"><button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-body hover:bg-red-50 hover:text-red-700"><LogOutIcon className="h-4 w-4" />Keluar</button></form>
              </div>
            </details>
          </div>
        </header>
        <main className={cn('mx-auto max-w-[1600px] px-4 pb-8 sm:px-8', isNewAnalysisPage || isResumeBuilderPage ? 'pt-5' : 'pt-6')}>{children}</main>
      </div>
    </div>
  )
}
