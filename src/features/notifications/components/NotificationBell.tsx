'use client'

import { BellIcon, MegaphoneIcon } from 'lucide-react'
import Link from 'next/link'
import * as React from 'react'

import { BookOpenCheckIcon, CoinsIcon, CrownIcon, SparklesIcon } from '@/components/ui/theme-icons'
import { cn } from '@/lib/utils'

import { countUnread, formatBadgeCount, formatRelativeTime } from '../lib/notifications.logic'
import type { NotificationItem, NotificationKind, NotificationTone } from '../types'

const SEEN_KEY = 'lk-notif-seen'
const REFETCH_AFTER_MS = 60_000
const REFETCH_ON_OPEN_AFTER_MS = 15_000

const kindIcon: Record<NotificationKind, React.ComponentType<{ className?: string }>> = {
  analysis_done: SparklesIcon,
  analysis_failed: SparklesIcon,
  go_expiring: CrownIcon,
  payment_pending: CoinsIcon,
  simulation: BookOpenCheckIcon,
  announcement: MegaphoneIcon,
}

const toneClass: Record<NotificationTone, string> = {
  info: 'bg-brand-50 text-brand-600',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
}

function readSeen(): number {
  try {
    const value = Number(window.localStorage.getItem(SEEN_KEY))
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

function writeSeen(value: number) {
  try {
    window.localStorage.setItem(SEEN_KEY, String(value))
  } catch {
    // Penyimpanan diblokir (mode privat): tanda terbaca berlaku untuk sesi ini saja.
  }
}

/**
 * Lonceng notifikasi dashboard. Notifikasi dihitung di server dari data yang sudah ada
 * (lihat notifications.service.ts); status terbaca disimpan di browser ini.
 */
export function NotificationBell() {
  const [items, setItems] = React.useState<NotificationItem[]>([])
  const [status, setStatus] = React.useState<'loading' | 'ready' | 'error'>('loading')
  const [open, setOpen] = React.useState(false)
  const [lastSeen, setLastSeen] = React.useState(0)
  const [highlightBefore, setHighlightBefore] = React.useState(0)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const fetchedAtRef = React.useRef(0)
  const panelId = React.useId()

  const load = React.useCallback(async () => {
    fetchedAtRef.current = Date.now()
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' })
      if (!response.ok) throw new Error('gagal')
      const body = (await response.json()) as { items?: NotificationItem[]; lastSeenAt?: number }
      setItems(Array.isArray(body.items) ? body.items : [])
      const serverSeen = typeof body.lastSeenAt === 'number' && Number.isFinite(body.lastSeenAt)
        ? body.lastSeenAt
        : 0
      if (serverSeen > 0) {
        setLastSeen((prev) => {
          const merged = Math.max(prev, serverSeen)
          if (merged > prev) writeSeen(merged)
          return merged
        })
      }
      setStatus('ready')
    } catch {
      setStatus((current) => (current === 'ready' ? current : 'error'))
    }
  }, [])

  React.useEffect(() => {
    setLastSeen(readSeen())
    void load()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - fetchedAtRef.current > REFETCH_AFTER_MS) void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  React.useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggle() {
    if (open) {
      setOpen(false)
      return
    }
    // Simpan batas lama agar item yang baru terlihat tetap ditandai di sesi buka ini.
    setHighlightBefore(lastSeen)
    const now = Date.now()
    setLastSeen(now)
    writeSeen(now)
    void fetch('/api/notifications', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
    setOpen(true)
    if (now - fetchedAtRef.current > REFETCH_ON_OPEN_AFTER_MS) void load()
  }

  const unread = status === 'ready' ? countUnread(items, lastSeen) : 0
  const label = unread > 0 ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-line text-body transition-colors hover:bg-page hover:text-brand-700"
      >
        <BellIcon className="h-[18px] w-[18px]" aria-hidden="true" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface"
          >
            {formatBadgeCount(unread)}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Daftar notifikasi"
          className="fixed inset-x-3 top-[70px] z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[24rem]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="text-sm font-extrabold text-heading">Notifikasi</h2>
            <Link
              href="/dashboard/riwayat"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              Riwayat analisis
            </Link>
          </div>

          <div className="max-h-[min(28rem,calc(100vh-9rem))] overflow-y-auto">
            {status === 'loading' && <p className="px-4 py-6 text-center text-xs text-muted">Memuat notifikasi...</p>}
            {status === 'error' && <p role="alert" className="px-4 py-6 text-center text-xs text-muted">Notifikasi belum dapat dimuat. Coba lagi nanti.</p>}
            {status === 'ready' && items.length === 0 && (
              <div className="px-4 py-8 text-center">
                <span className="icon-tile mx-auto grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <BellIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-heading">Belum ada notifikasi</p>
                <p className="mx-auto mt-1 max-w-[16rem] text-xs leading-5 text-muted">
                  Kabar soal analisis, paket, pembayaran, dan pengumuman akan muncul di sini.
                </p>
              </div>
            )}
            {status === 'ready' && items.length > 0 && (
              <ul className="divide-y divide-line">
                {items.map((item) => {
                  const Icon = kindIcon[item.kind]
                  const isNew = Date.parse(item.at) > highlightBefore
                  const content = (
                    <>
                      <span className={cn('icon-tile mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl', toneClass[item.tone])}>
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-[13px] font-bold leading-snug text-heading">{item.title}</span>
                          {isNew && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Baru" />}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted">{item.body}</span>
                        <span className="mt-1 block text-[11px] text-muted">{formatRelativeTime(item.at)}</span>
                      </span>
                    </>
                  )
                  const className = cn('flex gap-3 px-4 py-3 transition-colors', item.href && 'hover:bg-page', isNew && 'bg-brand-50/40')
                  return (
                    <li key={item.id}>
                      {item.href ? (
                        item.href.startsWith('http') ? (
                          <a href={item.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={className}>{content}</a>
                        ) : (
                          <Link href={item.href} onClick={() => setOpen(false)} className={className}>{content}</Link>
                        )
                      ) : (
                        <div className={className}>{content}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
