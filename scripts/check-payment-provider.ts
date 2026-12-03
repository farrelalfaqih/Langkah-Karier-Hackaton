/**
 * Diagnosa provider pembayaran yang benar-benar dilihat proses Node saat runtime.
 *
 * Skrip ini memakai `isDuitkuConfigured()` yang sama dengan aplikasi, jadi hasilnya
 * mencerminkan keputusan yang sungguh dipakai route /api/billing/orders.
 *
 * Penting: jalankan dengan environment yang sama seperti service produksi, bukan
 * dengan `source` file env secara manual. Contoh di VPS (systemd):
 *
 *   sudo systemd-run --wait --pipe --collect \
 *     --property=User=ubuntu \
 *     --property=WorkingDirectory=/home/ubuntu/LangkahKarier \
 *     --property=EnvironmentFile=/etc/langkahkarier/production.env \
 *     /usr/bin/npx tsx scripts/check-payment-provider.ts
 *
 * Tidak ada nilai rahasia yang dicetak penuh; hanya panjang dan potongan awal.
 */

import { isDuitkuConfigured } from '../src/features/wallet/services/duitku.service'

const DUITKU_VARS = ['DUITKU_MERCHANT_CODE', 'DUITKU_API_KEY', 'DUITKU_SANDBOX'] as const

function mask(value: string | undefined) {
  const raw = value ?? ''
  if (raw.length === 0) return '(kosong)'
  const shown = raw.length <= 6 ? `${raw.slice(0, 2)}…` : `${raw.slice(0, 4)}…${raw.slice(-2)}`
  return `${shown} (panjang ${raw.length})`
}

/**
 * Temuan yang membuat nilai terlihat "terisi" tetapi tetap gagal di runtime.
 * `trim()` menyembunyikan spasi, jadi nilai `" "` dianggap kosong oleh aplikasi.
 */
function inspect(raw: string | undefined) {
  const notes: string[] = []
  if (raw === undefined) {
    notes.push('variabel tidak ada di process.env')
    return notes
  }
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    notes.push(raw.length > 0 ? 'hanya berisi spasi/newline -> dianggap KOSONG oleh aplikasi' : 'bernilai string kosong -> dianggap KOSONG')
  }
  if (/^".*"$/.test(trimmed) || /^'.*'$/.test(trimmed)) {
    notes.push('nilai masih dibungkus tanda kutip; kutip ikut terbaca sebagai bagian nilai -> API Duitku akan menolak')
  }
  if (raw !== trimmed) {
    notes.push('ada spasi/newline di ujung nilai (aplikasi memakai trim, jadi aman, tetapi bersihkan)')
  }
  if (raw.charCodeAt(0) === 0xfeff) {
    notes.push('ada BOM di awal nilai -> hapus, sering muncul saat file disimpan dari Windows')
  }
  return notes
}

function reportGroup(title: string, names: readonly string[]) {
  console.log(`\n${title}`)
  for (const name of names) {
    const raw = process.env[name]
    const notes = inspect(raw)
    const status = notes.length === 0 ? 'OK' : notes.some((n) => n.includes('KOSONG') || n.includes('tidak ada')) ? 'KOSONG' : 'PERIKSA'
    console.log(`  [${status.padEnd(7)}] ${name} = ${mask(raw)}`)
    for (const note of notes) console.log(`            - ${note}`)
  }
}

const useDuitku = isDuitkuConfigured()

console.log('=== Diagnosa Provider Pembayaran Langkah Karier ===')
console.log(`NODE_ENV            : ${process.env.NODE_ENV ?? '(tidak diset)'}`)
console.log(`Working directory   : ${process.cwd()}`)
console.log(`APP_URL             : ${process.env.APP_URL ?? '(tidak diset)'}`)
console.log(`NEXT_PUBLIC_APP_URL : ${process.env.NEXT_PUBLIC_APP_URL ?? '(tidak diset)'}`)
console.log('Catatan: skrip ini TIDAK memuat file .env sendiri. Yang dibaca hanya')
console.log('environment proses, sama seperti service produksi. Jalankan lewat systemd-run')
console.log('dengan EnvironmentFile=/etc/langkahkarier/production.env agar hasilnya mewakili VPS.')

reportGroup('Duitku (DUITKU_*):', DUITKU_VARS)

console.log('\n=== Hasil ===')
console.log(`isDuitkuConfigured() = ${useDuitku}`)

if (useDuitku) {
  const sandbox = process.env.DUITKU_SANDBOX?.trim() === 'true'
  console.log(`Mode Duitku          = ${sandbox ? 'SANDBOX (api-sandbox.duitku.com)' : 'PRODUKSI (api-prod.duitku.com)'}`)
  console.log('Artinya: konfigurasi Duitku lengkap dan siap dipakai untuk order baru.')
} else {
  console.log('Artinya: konfigurasi Duitku belum lengkap sehingga checkout pembayaran akan gagal.')
  console.log('Periksa: nama variabel persis, nilai tidak kosong, dan proses sudah di-restart setelah file env disimpan.')
}
