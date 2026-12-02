import type { NotificationTone } from '../types'

/**
 * Pengumuman untuk semua pengguna. Tampil di lonceng notifikasi dashboard selama
 * `startsAt` <= sekarang < `endsAt`.
 *
 * Cara menambah pengumuman: tambahkan satu objek di ANNOUNCEMENTS lalu deploy.
 *   - `id`      unik dan tidak diubah lagi (dipakai untuk key dan tanda terbaca)
 *   - `startsAt`/`endsAt`  ISO dengan offset WIB, contoh '2026-12-01T00:00:00+07:00'
 *   - `href`    opsional; path internal ('/dashboard/saldo') atau https://
 *   - `tone`    'info' (default) | 'success' | 'warning' | 'danger'
 * Hapus pengumuman yang sudah lewat agar daftar tetap pendek.
 *
 * Kalau nanti pengumuman sering berganti, pindahkan ke tabel database + halaman admin.
 */
export interface Announcement {
  id: string
  title: string
  body: string
  href?: string
  startsAt: string
  endsAt: string
  tone?: NotificationTone
}

export const ANNOUNCEMENTS: readonly Announcement[] = [
  {
    id: 'tema-halloween-2026',
    title: 'Tema Halloween sudah hadir',
    body: 'Aktifkan lewat tombol bulan di pojok kanan atas. Kamu bisa kembali ke tema terang kapan saja.',
    startsAt: '2026-11-23T00:00:00+07:00',
    endsAt: '2026-12-07T00:00:00+07:00',
    tone: 'info',
  },
]

export function activeAnnouncements(list: readonly Announcement[], now: Date): Announcement[] {
  const nowMs = now.getTime()
  return list
    .filter((item) => {
      const start = Date.parse(item.startsAt)
      const end = Date.parse(item.endsAt)
      return Number.isFinite(start) && Number.isFinite(end) && start <= nowMs && nowMs < end
    })
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
}
