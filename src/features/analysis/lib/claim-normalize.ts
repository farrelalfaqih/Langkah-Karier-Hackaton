/**
 * Normalisasi & ekstraksi hard-facts untuk validator klaim.
 *
 * MURNI dan DETERMINISTIK — tanpa panggilan AI, tanpa randomness.
 * Preseden pola: example-fact-guard.ts (FLAG-ONLY, perlindungan placeholder).
 */

export const CLAIM_FACTS_VERSION = 'claim-facts-v1'

export type HardFactType =
  | 'angka'
  | 'uang'
  | 'persen'
  | 'tanggal'
  | 'durasi'
  | 'tool'
  | 'sertifikasi'
  | 'jabatan'

export interface ExtractedFact {
  type: HardFactType
  /** Teks mentah yang cocok di teks asli (lokasi = index + length). */
  raw: string
  index: number
  length: number
  /** Kandidat nilai kanonis (tipe numerik); match bila >= 1 kandidat ada di source. */
  candidates: number[]
  /** Istilah ternormalisasi untuk tipe kata (tool/sertifikasi/jabatan). */
  term?: string
  /** Nilai kanonis dalam bulan untuk tipe durasi. */
  months?: number
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function termRegex(term: string, flags = ''): RegExp {
  return new RegExp(`(?<![a-z0-9])${escapeRegExp(term)}(?![a-z0-9])`, flags)
}

export function containsTerm(normalizedText: string, term: string): boolean {
  return termRegex(term).test(normalizedText)
}

// ---------------------------------------------------------------------------
// Data konstanta (seed P0; tumbuh bertahap). Semua huruf kecil.
// ---------------------------------------------------------------------------

export const TOOLS_TERMS: readonly string[] = [
  'python', 'java', 'javascript', 'js', 'typescript', 'ts', 'php', 'golang', 'ruby',
  'c++', 'c#', 'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'html', 'css',
  'react', 'vue', 'angular', 'next.js', 'node.js', 'nodejs', 'node', 'laravel',
  'django', 'flask', 'spring boot', 'firebase', 'supabase', 'aws', 'google cloud',
  'gcp', 'azure', 'docker', 'kubernetes', 'git', 'github', 'gitlab', 'figma',
  'photoshop', 'adobe photoshop', 'illustrator', 'adobe illustrator', 'canva',
  'excel', 'microsoft excel', 'ms excel', 'google sheets', 'power bi', 'powerbi',
  'tableau', 'wordpress', 'seo', 'google ads', 'meta ads', 'facebook ads',
  'google analytics', 'tailwind', 'flutter', 'kotlin', 'swift', 'postman', 'jira',
  'trello', 'notion', 'slack', 'zapier', 'linux', 'windows server',
]

/** Kelompok alias: match pada salah satu anggota = match pada grup. */
export const TOOL_ALIAS_GROUPS: ReadonlyArray<readonly string[]> = [
  ['excel', 'microsoft excel', 'ms excel'],
  ['nodejs', 'node.js', 'node'],
  ['gcp', 'google cloud'],
  ['photoshop', 'adobe photoshop'],
  ['illustrator', 'adobe illustrator'],
  ['powerbi', 'power bi'],
  ['javascript', 'js'],
  ['typescript', 'ts'],
]

export const CERT_PATTERNS: readonly string[] = [
  'iso 9001', 'iso 14001', 'iso 27001', 'iso 22000', 'iso 45001', 'security+',
  'cissp', 'cism', 'ccna', 'ccnp', 'mcse', 'scjp', 'toefl', 'ielts', 'toeic',
  'comptia a+', 'comptia network+', 'pmp', 'prince2', 'six sigma',
  'aws certified', 'google analytics certified', 'google ads certified',
  'microsoft certified', 'cisco certified', 'bnsp', 'lsp',
]

export const ROLE_WORDS: readonly string[] = [
  'intern', 'internship', 'magang', 'staff', 'karyawan', 'admin', 'administrator',
  'manager', 'manajer', 'supervisor', 'lead', 'leader', 'head', 'kepala',
  'developer', 'programmer', 'engineer', 'insinyur', 'designer', 'desainer',
  'analyst', 'analis', 'specialist', 'spesialis', 'coordinator', 'koordinator',
  'officer', 'consultant', 'konsultan', 'assistant', 'asisten', 'secretary',
  'sekretaris', 'receptionist', 'resepsionis', 'tutor', 'guru', 'teacher',
  'editor', 'writer', 'penulis', 'translator', 'penerjemah', 'operator',
  'teknisi', 'technician', 'recruiter', 'rekruter', 'mentor', 'pelatih',
  'trainer', 'freelancer', 'kasir', 'cashier', 'barista', 'waiter', 'pelayan',
  'driver', 'pengemudi', 'surveyor',
]

// ---------------------------------------------------------------------------
// Angka: token + kandidat kanonis (interpretasi ganda ID/EN).
// ---------------------------------------------------------------------------

const SUFFIX_MULTIPLIER: Record<string, number> = {
  rb: 1e3,
  ribu: 1e3,
  k: 1e3,
  jt: 1e6,
  juta: 1e6,
  miliar: 1e9,
}

/**
 * Token angka: opsional prefix Rp, digit dengan pemisah, opsional suffix
 * skala (tidak boleh lanjut jadi huruf lain, mis. "5km"), opsional %.
 */
const NUMBER_TOKEN = /(?<![a-z0-9])(?:rp\.?\s*)?\d+(?:[.,]\d+)*(?:\s*(?:miliar|juta|ribu|jt|rb|k)(?![a-z]))?%?/gi

const DURATION_TOKEN = /(?<![a-z0-9])(\d+(?:[.,]\d+)?)\s*(tahun|thn|year|yr|bulan|bln|month|mo)(?![a-z])/gi

const YEAR_TOKEN = /(?<![0-9])(?:19|20)\d{2}(?![0-9])/g

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/**
 * Kandidat nilai kanonis untuk body digit murni (tanpa prefix/suffix).
 * Format ambigu menghasilkan kandidat ganda; format jelas satu kandidat.
 * (Mirror pola numbers() di example-fact-guard.ts, plus ID "10.000,5".)
 */
export function numericCandidates(body: string): number[] {
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(body)) {
    // Grup ribuan penuh — pembacaan ID dan EN sama.
    return [round6(Number(body.replace(/[.,]/g, '')))]
  }
  if (body.includes('.') && body.includes(',')) {
    // Pemisah terakhir = desimal; sisanya ribuan.
    const lastSepIndex = Math.max(body.lastIndexOf('.'), body.lastIndexOf(','))
    const thousandsSep = body[lastSepIndex] === '.' ? ',' : '.'
    const intPart = body.slice(0, lastSepIndex).split(thousandsSep).join('')
    const value = Number(`${intPart}.${body.slice(lastSepIndex + 1)}`)
    return Number.isFinite(value) ? [round6(value)] : []
  }
  if (body.includes(',')) {
    // Bukan pola ribuan → koma = desimal (ID).
    const value = Number(body.replace(/,/g, '.'))
    return Number.isFinite(value) ? [round6(value)] : []
  }
  const value = Number(body)
  return Number.isFinite(value) ? [round6(value)] : []
}

function extractNumericFacts(
  text: string,
  claimed: Array<{ start: number; end: number }>,
): ExtractedFact[] {
  const facts: ExtractedFact[] = []
  for (const match of text.matchAll(NUMBER_TOKEN)) {
    const index = match.index ?? 0
    const end = index + match[0].length
    if (claimed.some(range => index < range.end && end > range.start)) continue
    const token = match[0]
    const isPercent = token.endsWith('%')
    const isUang = /^rp/i.test(token)
    const suffixMatch = /(?:\s*)(miliar|juta|ribu|jt|rb|k)\s*$/i.exec(token.replace(/%\s*$/, ''))
    const multiplier = suffixMatch ? SUFFIX_MULTIPLIER[suffixMatch[1].toLowerCase()] ?? 1 : 1
    const body = token
      .replace(/^rp\.?\s*/i, '')
      .replace(/%\s*$/, '')
      .replace(/(?:\s*)(miliar|juta|ribu|jt|rb|k)\s*$/i, '')
      .trim()
    const candidates = numericCandidates(body).map(value => round6(value * multiplier))
    if (candidates.length === 0) continue

    facts.push({
      type: isPercent ? 'persen' : isUang ? 'uang' : 'angka',
      raw: token,
      index,
      length: end - index,
      candidates,
    })
  }
  return facts
}

function buildAlternation(terms: readonly string[]): RegExp {
  const sorted = [...terms].sort((a, b) => b.length - a.length).map(escapeRegExp)
  return new RegExp(`(?<![a-z0-9])(?:${sorted.join('|')})(?![a-z0-9])`, 'gi')
}

const TOOLS_PATTERN = buildAlternation(TOOLS_TERMS)
const CERTS_PATTERN = buildAlternation(CERT_PATTERNS)
const ROLES_PATTERN = buildAlternation(ROLE_WORDS)

/**
 * Ekstraksi seluruh hard-facts dari satu teks.
 *
 * Urutan klaim rentang: fakta kata (tool/sertifikasi/jabatan) lebih dulu,
 * lalu durasi, lalu tanggal — supaya digit di dalam nama sertifikasi/tool
 * ("ISO 27001") atau di dalam durasi ("3 tahun") tidak terhitung ulang
 * sebagai angka berdiri sendiri.
 *
 * Nama bulan ("Januari") sengaja TIDAK diekstrak — hampir semua CV
 * menyebutnya; memflag-nya hanya menghasilkan false positive massal.
 */
export function extractHardFacts(text: string): ExtractedFact[] {
  const claimed: Array<{ start: number; end: number }> = []
  const facts: ExtractedFact[] = []
  const claim = (index: number, length: number) => claimed.push({ start: index, end: index + length })
  const isClaimed = (index: number, end: number) =>
    claimed.some(range => index < range.end && end > range.start)

  for (const [pattern, type] of [
    [TOOLS_PATTERN, 'tool'],
    [CERTS_PATTERN, 'sertifikasi'],
    [ROLES_PATTERN, 'jabatan'],
  ] as const) {
    for (const match of text.matchAll(pattern)) {
      const index = match.index ?? 0
      claim(index, match[0].length)
      facts.push({
        type,
        raw: match[0],
        index,
        length: match[0].length,
        candidates: [],
        term: match[0].toLowerCase(),
      })
    }
  }

  for (const match of text.matchAll(DURATION_TOKEN)) {
    const index = match.index ?? 0
    const length = match[0].length
    if (isClaimed(index, index + length)) continue
    const valueCandidates = numericCandidates(match[1])
    const isYears = /^(tahun|thn|year|yr)$/i.test(match[2])
    const months = valueCandidates.map(value => round6(value * (isYears ? 12 : 1)))
    claim(index, length)
    facts.push({
      type: 'durasi',
      raw: match[0],
      index,
      length,
      candidates: months,
      months: months[0],
    })
  }

  for (const match of text.matchAll(YEAR_TOKEN)) {
    const index = match.index ?? 0
    const length = match[0].length
    if (isClaimed(index, index + length)) continue
    claim(index, length)
    facts.push({
      type: 'tanggal',
      raw: match[0],
      index,
      length,
      candidates: [Number(match[0])],
    })
  }

  facts.push(...extractNumericFacts(text, claimed))

  return facts.sort((a, b) => a.index - b.index)
}

export { round6 }
