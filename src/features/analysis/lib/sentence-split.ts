/**
 * Pemecah kalimat untuk contoh revisi. Prinsip: lebih baik TIDAK memecah
 * daripada memotong di tengah singkatan, gelar, inisial nama, versi, atau
 * angka. Kalimat hanya dipecah bila setelah tanda akhir ada spasi lalu
 * huruf kapital/angka/kutipan, DAN kata sebelum titik bukan singkatan.
 */

/** Singkatan umum (huruf kecil, tanpa titik) yang biasanya diikuti nama/angka. */
const ABBREVIATIONS = new Set([
  // gelar dan sapaan
  'dr', 'drs', 'dra', 'prof', 'ir', 'h', 'hj', 'kh', 'bpk', 'tn', 'ny', 'mr', 'mrs', 'ms',
  // badan usaha dan lembaga
  'pt', 'cv', 'ud', 'tbk', 'inc', 'ltd', 'co', 'corp', 'llc', 'persero',
  // alamat dan institusi
  'jl', 'gg', 'no', 'kab', 'kec', 'kel', 'prov', 'sdn', 'smp', 'sma', 'smk', 'rs', 'rsu', 'rsud',
  // umum
  'dll', 'dsb', 'dst', 'dkk', 'yth', 'hal', 'vs', 'etc', 'rp', 'tel', 'telp', 'fig', 'vol', 'approx', 'cth', 'mis', 'sbb',
])

/** Gelar akademik bertitik: S.Kom., M.T., M.Sc., S.E., Ph.D., dst. */
const DOTTED_TITLE = /^(?:[A-Za-z]{1,4}\.){2,}$/

/** Kata terakhir sebelum spasi, termasuk titik penutupnya. */
function lastToken(text: string): string {
  const match = text.match(/(\S+)$/)
  return match ? match[1] : ''
}

export function endsWithAbbreviation(beforeBoundary: string): boolean {
  const token = lastToken(beforeBoundary).replace(/^[("“'[]+/, '')
  if (!token.endsWith('.')) return false
  // Inisial nama satu huruf: "M.", "H.", "A."
  if (/^[A-Za-z]\.$/.test(token)) return true
  // Gelar bertitik: "S.Kom.", "M.Sc.", "Ph.D."
  if (DOTTED_TITLE.test(token)) return true
  const bare = token.slice(0, -1).toLowerCase()
  return ABBREVIATIONS.has(bare)
}

const BOUNDARY = /([.!?]["”')\]]*)\s+(?=["“(\[]?[A-Z0-9])/g

function compact(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Pecah teks menjadi kalimat. Kalimat yang sangat pendek digabung ke
 * kalimat sebelumnya supaya tidak ada bullet berisi satu-dua kata.
 */
export function splitSentences(text: string, minLength = 20): string[] {
  const source = compact(text)
  const parts: string[] = []
  let start = 0
  for (const match of source.matchAll(BOUNDARY)) {
    const end = (match.index ?? 0) + match[1].length
    const candidate = source.slice(start, end)
    // Titik di antara angka tanpa spasi (3.91, v2.0, Rp61.716.981) tidak
    // pernah menjadi batas karena BOUNDARY mewajibkan spasi setelahnya.
    if (match[1].startsWith('.') && endsWithAbbreviation(candidate)) continue
    parts.push(candidate.trim())
    start = (match.index ?? 0) + match[0].length
  }
  const rest = source.slice(start).trim()
  if (rest) parts.push(rest)

  const merged: string[] = []
  for (const part of parts) {
    if (merged.length > 0 && part.length < minLength) merged[merged.length - 1] += ` ${part}`
    else merged.push(part)
  }
  return merged
}

/**
 * Cari pemotongan yang salah pada hasil pemecahan: dua bullet berurutan yang
 * di teks asli sebenarnya satu kalimat (A + "." + spasi + B) padahal A
 * berakhir pada singkatan/inisial/gelar, atau A+"."+B menempel tanpa spasi
 * (angka desimal, versi, rupiah). Mengembalikan daftar pasangan bermasalah.
 */
export function findBrokenSplits(before: string, bullets: string[]): Array<{ left: string; right: string }> {
  const source = compact(before)
  const clean = bullets.map(bullet => compact(bullet.replace(/^[•\-*]\s*/, '')))
  const broken: Array<{ left: string; right: string }> = []
  for (let index = 0; index < clean.length - 1; index += 1) {
    const left = clean[index]
    const right = clean[index + 1]
    if (endsWithAbbreviation(`${left}.`) && source.includes(`${left}. ${right}`)) {
      broken.push({ left, right })
    } else if (source.includes(`${left}.${right}`)) {
      broken.push({ left, right })
    }
  }
  return broken
}