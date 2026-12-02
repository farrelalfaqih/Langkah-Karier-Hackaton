'use client'

import * as React from 'react'
import { LoaderCircleIcon, XIcon } from 'lucide-react'
import { AlertTriangleIcon, ArchiveIcon, CheckCircle2Icon, CircleHelpIcon, CoinsIcon, DownloadIcon, LockKeyholeIcon, MailCheckIcon, RefreshCwIcon, SendIcon, ShieldCheckIcon, Trash2Icon, UserRoundCheckIcon, type GraphicIconComponent as LucideIcon } from '@/components/ui/illustrated-icons'

import { cn } from '@/lib/utils'

export type ConfirmationDialogVariant =
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'retry'
  | 'credit'
  | 'security'
  | 'email'
  | 'profile'
  | 'share'
  | 'archive'
  | 'sessions'
  | 'download'

interface ConfirmationDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  /** @deprecated Gunakan `variant` untuk memilih ikon dan warna dialog. */
  tone?: 'primary' | 'danger'
  variant?: ConfirmationDialogVariant
  busy?: boolean
  confirmDisabled?: boolean
  details?: React.ReactNode
  notice?: React.ReactNode
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

const variants: Record<ConfirmationDialogVariant, {
  icon: LucideIcon
  iconClassName: string
  iconRingClassName: string
  confirmClassName: string
  accentClassName: string
}> = {
  info: {
    icon: CircleHelpIcon,
    iconClassName: 'bg-[color:var(--hx-eaf2ff)] text-brand-700',
    iconRingClassName: 'ring-blue-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-brand-600 via-blue-400 to-cyan-300',
  },
  download: {
    icon: DownloadIcon,
    iconClassName: 'bg-[color:var(--hx-eaf2ff)] text-brand-700',
    iconRingClassName: 'ring-blue-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-brand-600 via-blue-400 to-cyan-300',
  },
  success: {
    icon: CheckCircle2Icon,
    iconClassName: 'bg-emerald-50 text-emerald-600',
    iconRingClassName: 'ring-emerald-100',
    confirmClassName: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20',
    accentClassName: 'from-emerald-600 via-emerald-400 to-cyan-300',
  },
  warning: {
    icon: AlertTriangleIcon,
    iconClassName: 'bg-amber-50 text-amber-600',
    iconRingClassName: 'ring-amber-100',
    confirmClassName: 'bg-amber-500 hover:bg-amber-600 shadow-amber-600/20',
    accentClassName: 'from-amber-500 via-orange-400 to-amber-200',
  },
  danger: {
    icon: Trash2Icon,
    iconClassName: 'bg-red-50 text-red-600',
    iconRingClassName: 'ring-red-100',
    confirmClassName: 'bg-red-600 hover:bg-red-700 shadow-red-600/20',
    accentClassName: 'from-red-600 via-rose-400 to-orange-300',
  },
  retry: {
    icon: RefreshCwIcon,
    iconClassName: 'bg-[color:var(--hx-eaf2ff)] text-brand-700',
    iconRingClassName: 'ring-blue-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-brand-600 via-blue-400 to-cyan-300',
  },
  credit: {
    icon: CoinsIcon,
    iconClassName: 'bg-amber-50 text-amber-600',
    iconRingClassName: 'ring-amber-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-amber-400 via-brand-500 to-blue-400',
  },
  security: {
    icon: ShieldCheckIcon,
    iconClassName: 'bg-violet-50 text-violet-600',
    iconRingClassName: 'ring-violet-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-violet-500 via-brand-500 to-cyan-300',
  },
  email: {
    icon: MailCheckIcon,
    iconClassName: 'bg-sky-50 text-sky-600',
    iconRingClassName: 'ring-sky-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-sky-500 via-brand-500 to-cyan-300',
  },
  profile: {
    icon: UserRoundCheckIcon,
    iconClassName: 'bg-blue-50 text-brand-700',
    iconRingClassName: 'ring-blue-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-brand-600 via-blue-400 to-violet-300',
  },
  share: {
    icon: SendIcon,
    iconClassName: 'bg-emerald-50 text-emerald-600',
    iconRingClassName: 'ring-emerald-100',
    confirmClassName: 'bg-brand-600 hover:bg-brand-700 shadow-blue-600/20',
    accentClassName: 'from-emerald-500 via-brand-500 to-blue-300',
  },
  archive: {
    icon: ArchiveIcon,
    iconClassName: 'bg-amber-50 text-amber-600',
    iconRingClassName: 'ring-amber-100',
    confirmClassName: 'bg-amber-500 hover:bg-amber-600 shadow-amber-600/20',
    accentClassName: 'from-amber-500 via-orange-400 to-amber-200',
  },
  sessions: {
    icon: LockKeyholeIcon,
    iconClassName: 'bg-red-50 text-red-600',
    iconRingClassName: 'ring-red-100',
    confirmClassName: 'bg-red-600 hover:bg-red-700 shadow-red-600/20',
    accentClassName: 'from-red-600 via-rose-400 to-orange-300',
  },
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Kembali',
  tone,
  variant,
  busy = false,
  confirmDisabled = false,
  details,
  notice,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null)
  const dialogRef = React.useRef<HTMLElement>(null)
  const previouslyFocusedRef = React.useRef<HTMLElement | null>(null)
  const busyRef = React.useRef(busy)
  const onCancelRef = React.useRef(onCancel)
  const titleId = React.useId()
  const descriptionId = React.useId()
  const resolvedVariant = variant ?? (tone === 'danger' ? 'danger' : 'info')
  const appearance = variants[resolvedVariant]
  const Icon = appearance.icon

  React.useEffect(() => {
    busyRef.current = busy
    onCancelRef.current = onCancel
  }, [busy, onCancel])

  React.useEffect(() => {
    if (!open) return

    previouslyFocusedRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => cancelButtonRef.current?.focus(), 0)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) {
        onCancelRef.current()
        return
      }

      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocusedRef.current?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6" role="presentation">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-[color:var(--hx-scrim-102346)]/60 backdrop-blur-[4px]"
        aria-label="Tutup konfirmasi"
        disabled={busy}
        onClick={onCancel}
      />

      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={busy}
        className="relative w-full max-w-[520px] overflow-hidden rounded-[26px] border border-white/80 bg-white shadow-[0_30px_100px_rgba(9,30,66,.34)]"
      >
        <div className={cn('h-1.5 bg-gradient-to-r', appearance.accentClassName)} />
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-blue-100/55 blur-3xl" />

        <div className="relative px-5 pb-5 pt-6 sm:px-7 sm:pb-7">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Tutup"
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-[color:var(--hx-f2f6fc)] text-[color:var(--hx-71809b)] transition hover:bg-[color:var(--hx-e8eef8)] hover:text-[color:var(--hx-263756)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:opacity-50"
          >
            <XIcon className="h-4 w-4" />
          </button>

          <div className="flex items-start gap-4 pr-10">
            <span className={cn(
              'icon-tile icon-tile--circle flex h-16 w-16 shrink-0 items-center justify-center rounded-full ring-8',
              appearance.iconClassName,
              appearance.iconRingClassName,
            )}>
              <Icon className="icon-art h-8 w-8" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <h2 id={titleId} className="text-xl font-extrabold tracking-tight text-[color:var(--hx-10234d)] sm:text-2xl">
                {title}
              </h2>
              <p id={descriptionId} className="mt-2 text-sm leading-6 text-[color:var(--hx-607293)]">
                {description}
              </p>
            </div>
          </div>

          {details && (
            <div className="mt-5 rounded-2xl border border-[color:var(--hx-dce8f7)] bg-[color:var(--hx-f7faff)] p-4 text-sm leading-6 text-[color:var(--hx-40547b)]">
              {details}
            </div>
          )}

          {notice && (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900">
              <span className="icon-tile mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <ShieldCheckIcon className="icon-art h-4 w-4" />
              </span>
              <div className="min-w-0 text-sm leading-5">{notice}</div>
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              ref={cancelButtonRef}
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="order-2 min-h-12 rounded-xl border border-[color:var(--hx-cbd9ec)] bg-white px-4 text-sm font-bold text-[color:var(--hx-40547b)] transition hover:border-[color:var(--hx-aebfd7)] hover:bg-[color:var(--hx-f5f8fc)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy || confirmDisabled}
              className={cn(
                'order-1 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-lg transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60 sm:order-2',
                appearance.confirmClassName,
              )}
            >
              {busy ? <LoaderCircleIcon className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
              {busy ? 'Memproses...' : confirmLabel}
            </button>
          </div>

          <p className="mt-4 text-center text-[11px] leading-5 text-[color:var(--hx-8794aa)]">
            Tindakan hanya dijalankan setelah kamu menekan tombol konfirmasi.
          </p>
        </div>
      </section>
    </div>
  )
}
