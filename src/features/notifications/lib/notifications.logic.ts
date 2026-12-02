import type { NotificationItem } from '../types'
import { activeAnnouncements, type Announcement } from './announcements'

/**
 * Logika murni notifikasi turunan: tidak ada tabel notifikasi. Daftar dihitung dari data
 * yang sudah ada setiap kali lonceng dibuka. Semua waktu dibandingkan dengan `now` yang
 * disuntikkan supaya bisa diuji.
 */

const DAY_MS = 86_400_000

export const NOTIFICATION_LIMIT = 10
export const RECENT_ANALYSIS_DAYS = 7
export const PENDING_ORDER_DAYS = 3
export const EXPIRING_GO_DAYS = 3
export const SIMULATION_LOOKAHEAD_DAYS = 3

export interface NotificationSources {
  analyses: ReadonlyArray<{
    id: string
    status: string
    targetRole: string
    cvFilename: string | null
    completedAt: Date | null
    updatedAt: Date
  }>
  /** Akhir masa aktif Langkah Go. null = tidak aktif. */
  goValidUntil: Date | null
  pendingOrders: ReadonlyArray<{
    orderId: string
    productName: string
    createdAt: Date
    expiresAt: Date | null
  }>
  simulations: ReadonlyArray<{
    slug: string
    title: string
    opensAt: Date
    closesAt: Date
  }>
  announcements: readonly Announcement[]
}

const wibFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
})
const formatWib = (date: Date) => `${wibFormatter.format(date)} WIB`

function analysisLabel(analysis: NotificationSources['analyses'][number]) {
  return analysis.cvFilename?.trim() || analysis.targetRole.trim() || 'CV kamu'
}

export function buildNotifications(
  sources: NotificationSources,
  now: Date = new Date(),
  limit: number = NOTIFICATION_LIMIT,
): NotificationItem[] {
  const nowMs = now.getTime()
  const items: NotificationItem[] = []

  for (const analysis of sources.analyses) {
    const done = analysis.status === 'completed'
    if (!done && analysis.status !== 'failed') continue
    const at = done ? (analysis.completedAt ?? analysis.updatedAt) : analysis.updatedAt
    if (nowMs - at.getTime() > RECENT_ANALYSIS_DAYS * DAY_MS) continue
    items.push({
      id: `${done ? 'analysis_done' : 'analysis_failed'}:${analysis.id}`,
      kind: done ? 'analysis_done' : 'analysis_failed',
      title: done ? 'Analisis CV selesai' : 'Analisis CV belum berhasil',
      body: done
        ? `${analysisLabel(analysis)}: laporan sudah siap dilihat.`
        : `${analysisLabel(analysis)}: analisis tidak berhasil. Buka detailnya untuk mencoba lagi.`,
      href: `/dashboard/analisis/${analysis.id}`,
      at: at.toISOString(),
      tone: done ? 'success' : 'danger',
    })
  }

  if (sources.goValidUntil) {
    const remaining = sources.goValidUntil.getTime() - nowMs
    if (remaining > 0 && remaining <= EXPIRING_GO_DAYS * DAY_MS) {
      const timeLeft = remaining < DAY_MS ? 'kurang dari 1 hari' : `${Math.ceil(remaining / DAY_MS)} hari`
      items.push({
        id: `go_expiring:${sources.goValidUntil.toISOString().slice(0, 10)}`,
        kind: 'go_expiring',
        title: 'Langkah Go segera berakhir',
        body: `Berakhir dalam ${timeLeft}. Perpanjang supaya AI Builder dan tryout Premium tidak terputus.`,
        href: '/dashboard/saldo#paket-langkah-go',
        at: new Date(sources.goValidUntil.getTime() - EXPIRING_GO_DAYS * DAY_MS).toISOString(),
        tone: 'warning',
      })
    }
  }

  for (const order of sources.pendingOrders) {
    if (nowMs - order.createdAt.getTime() > PENDING_ORDER_DAYS * DAY_MS) continue
    if (order.expiresAt && order.expiresAt.getTime() <= nowMs) continue
    items.push({
      id: `payment_pending:${order.orderId}`,
      kind: 'payment_pending',
      title: 'Menunggu pembayaran',
      body: order.expiresAt
        ? `${order.productName}: selesaikan pembayaran sebelum ${formatWib(order.expiresAt)}.`
        : `${order.productName}: selesaikan pembayaranmu.`,
      href: '/dashboard/saldo',
      at: order.createdAt.toISOString(),
      tone: 'warning',
    })
  }

  for (const sim of sources.simulations) {
    const opensMs = sim.opensAt.getTime()
    const closesMs = sim.closesAt.getTime()
    if (closesMs <= nowMs) continue
    const href = `/dashboard/tryout/${sim.slug}`
    if (opensMs <= nowMs) {
      items.push({
        id: `simulation:${sim.slug}:open`,
        kind: 'simulation',
        title: 'Simulasi sedang dibuka',
        body: `${sim.title} ditutup ${formatWib(sim.closesAt)}.`,
        href,
        at: sim.opensAt.toISOString(),
        tone: 'info',
      })
    } else if (opensMs - nowMs <= SIMULATION_LOOKAHEAD_DAYS * DAY_MS) {
      items.push({
        id: `simulation:${sim.slug}:soon`,
        kind: 'simulation',
        title: 'Simulasi segera dibuka',
        body: `${sim.title} dibuka ${formatWib(sim.opensAt)}.`,
        href,
        at: new Date(opensMs - SIMULATION_LOOKAHEAD_DAYS * DAY_MS).toISOString(),
        tone: 'info',
      })
    }
  }

  for (const announcement of activeAnnouncements(sources.announcements, now)) {
    items.push({
      id: `announcement:${announcement.id}`,
      kind: 'announcement',
      title: announcement.title,
      body: announcement.body,
      href: announcement.href ?? null,
      at: new Date(announcement.startsAt).toISOString(),
      tone: announcement.tone ?? 'info',
    })
  }

  const seen = new Set<string>()
  return items
    .filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, limit))
}

/** Jumlah notifikasi yang `at`-nya lebih baru dari saat lonceng terakhir dibuka. */
export function countUnread(items: readonly Pick<NotificationItem, 'at'>[], lastSeenMs: number): number {
  return items.filter((item) => Date.parse(item.at) > lastSeenMs).length
}

export function formatBadgeCount(count: number): string {
  return count > 9 ? '9+' : String(count)
}

export function formatRelativeTime(atIso: string, now: Date = new Date()): string {
  const at = Date.parse(atIso)
  if (!Number.isFinite(at)) return ''
  const diff = Math.max(0, now.getTime() - at)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'baru saja'
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} hari lalu`
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(at))
}
