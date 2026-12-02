export type NotificationTone = 'info' | 'success' | 'warning' | 'danger'

export type NotificationKind =
  | 'analysis_done'
  | 'analysis_failed'
  | 'go_expiring'
  | 'payment_pending'
  | 'simulation'
  | 'announcement'

export interface NotificationItem {
  /** Stabil antar pemuatan (dipakai sebagai key dan untuk deduplikasi). */
  id: string
  kind: NotificationKind
  title: string
  body: string
  href: string | null
  /** ISO. Untuk peristiwa = waktu terjadinya; untuk pengingat = saat pengingat mulai relevan. */
  at: string
  tone: NotificationTone
}
