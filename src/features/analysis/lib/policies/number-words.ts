/**
 * Kata bilangan (V5.2, master Bagian 23.2 dan 23.6). Dipakai Fact Guard agar
 * "tiga" dan "3" dianggap angka yang sama. Kamus bahasa, bukan bidang.
 */

const ID_UNITS: Record<string, number> = {
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
}
const ID_SPECIAL: Record<string, number> = {
  sepuluh: 10, sebelas: 11, seratus: 100, seribu: 1000, sejuta: 1_000_000,
}
const EN_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1000,
}

/**
 * Kata yang terlalu sering dipakai sebagai kata biasa ("satu tim", "one of", "a")
 * sehingga tidak dihitung sebagai angka baru di draf. Tetap dikenali di teks sumber.
 */
export const AMBIGUOUS_NUMBER_WORDS: ReadonlySet<string> = new Set(['satu', 'one', 'nol', 'zero'])

export interface NumberWordMatch {
  raw: string
  value: number
  index: number
  length: number
}

const ID_UNIT_ALT = Object.keys(ID_UNITS).join('|')
const ID_PATTERN = new RegExp(
  `(?<![a-z])(?:(?:${ID_UNIT_ALT})\\s+(?:puluh|ratus|ribu|juta)(?:\\s+(?:${ID_UNIT_ALT}))?|(?:${ID_UNIT_ALT})\\s+belas|${Object.keys(ID_SPECIAL).join('|')}|${ID_UNIT_ALT})(?![a-z])`,
  'gi',
)
const EN_PATTERN = new RegExp(`(?<![a-z])(?:${Object.keys(EN_WORDS).join('|')})(?![a-z])`, 'gi')

function idValue(raw: string): number | null {
  const words = raw.toLowerCase().split(/\s+/)
  if (words.length === 1) return ID_UNITS[words[0]!] ?? ID_SPECIAL[words[0]!] ?? null
  const base = ID_UNITS[words[0]!]
  if (base === undefined) return null
  const scale = words[1]
  const extra = words[2] ? ID_UNITS[words[2]] ?? 0 : 0
  if (scale === 'belas') return 10 + base
  if (scale === 'puluh') return base * 10 + extra
  if (scale === 'ratus') return base * 100 + extra
  if (scale === 'ribu') return base * 1000 + extra
  if (scale === 'juta') return base * 1_000_000 + extra
  return null
}

/** Semua kata bilangan dalam teks, beserta posisinya. */
export function findNumberWords(text: string): NumberWordMatch[] {
  const matches: NumberWordMatch[] = []
  const taken: Array<[number, number]> = []
  for (const match of text.matchAll(ID_PATTERN)) {
    const value = idValue(match[0])
    if (value === null) continue
    const index = match.index ?? 0
    matches.push({ raw: match[0], value, index, length: match[0].length })
    taken.push([index, index + match[0].length])
  }
  for (const match of text.matchAll(EN_PATTERN)) {
    const index = match.index ?? 0
    if (taken.some(([s, e]) => index >= s && index < e)) continue
    const value = EN_WORDS[match[0].toLowerCase()]
    if (value === undefined) continue
    matches.push({ raw: match[0], value, index, length: match[0].length })
  }
  return matches.sort((a, b) => a.index - b.index)
}
