const MS_PER_DAY = 86_400_000

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const WEEKDAY_SHORT_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const

/** Mengembalikan kunci tanggal `YYYY-MM-DD` menurut zona WIB (`Asia/Jakarta`). */
export function wibDayKey(date: Date = new Date()): string {
  return wibDateFormatter.format(date)
}

/** Mengubah string `YYYY-MM-DD` ke epoch ms UTC midnight untuk aritmetika hari kalender yang aman dari timezone host. */
function parseDayKeyUtcMs(dayKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey)
  if (!match) {
    throw new Error(`Invalid WIB day key: ${dayKey}`)
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

/** Menggeser tanggal `YYYY-MM-DD` sebesar `deltaDays` (negatif atau positif). */
export function shiftWibDay(dayKey: string, deltaDays: number): string {
  const shifted = new Date(parseDayKeyUtcMs(dayKey) + deltaDays * MS_PER_DAY)
  const y = shifted.getUTCFullYear()
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const d = String(shifted.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Selisih hari kalender integer (`laterDayKey - earlierDayKey`). */
export function diffWibDays(laterDayKey: string, earlierDayKey: string): number {
  return Math.round((parseDayKeyUtcMs(laterDayKey) - parseDayKeyUtcMs(earlierDayKey)) / MS_PER_DAY)
}

/** Tanggal awal bulan (`YYYY-MM-01`) pada zona WIB. */
export function wibMonthStartKey(dayKeyOrDate: string | Date = new Date()): string {
  const key = typeof dayKeyOrDate === 'string' ? dayKeyOrDate : wibDayKey(dayKeyOrDate)
  return `${key.slice(0, 7)}-01`
}

/** `Date` tepat pada pukul `00:00:00+07:00` untuk kunci hari WIB tertentu. */
export function wibStartOfDay(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00+07:00`)
}

/** Indeks hari dalam minggu (0 = Senin ... 6 = Minggu). */
export function wibDayOfWeekMonFirst(dayKey: string): number {
  const utcDay = new Date(parseDayKeyUtcMs(dayKey)).getUTCDay()
  return (utcDay + 6) % 7
}

/** Mengembalikan 7 hari Senin–Minggu untuk minggu WIB yang memuat `todayKey`. */
export function wibWeekDays(todayKey: string): Array<{ day: string; label: string }> {
  const mondayOffset = -wibDayOfWeekMonFirst(todayKey)
  return WEEKDAY_SHORT_LABELS.map((label, idx) => ({
    day: shiftWibDay(todayKey, mondayOffset + idx),
    label,
  }))
}
