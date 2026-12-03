import {
  CLAIM_FACTS_VERSION,
  TOOL_ALIAS_GROUPS,
  containsTerm,
  escapeRegExp,
  extractHardFacts,
  normalizeText,
  type ExtractedFact,
  type HardFactType,
} from './claim-normalize'

export const CLAIM_VALIDATOR_VERSION = 'hard-facts-v1'

export type FactStatus = 'fakta_dipertahankan' | 'butuh_bukti'

export interface ClaimFinding {
  /** Teks mentah di rewrite (lokasi = index + length terhadap rewrite asli). */
  fact: string
  type: HardFactType
  /** Nilai kanonis (angka/durasi/tanggal) atau istilah (kata). */
  normalized: string
  index: number
  length: number
  status: FactStatus
}

export interface ClaimReport {
  validatorVersion: string
  factsVersion: string
  findings: ClaimFinding[]
  summary: { total: number; dipertahankan: number; butuhBukti: number }
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

function canonical(value: number): string {
  return String(round6(value))
}

function aliasGroupFor(term: string): readonly string[] {
  return TOOL_ALIAS_GROUPS.find(group => group.includes(term)) ?? [term]
}

/**
 * Kebijakan kecocokan per tipe:
 * - angka/uang  : kandidat kanonis (interpretasi ganda ID/EN) ada di kumpulan
 *                 angka source (uang dan angka saling cocok — Rp hanya format).
 * - persen      : STRICT — harus ada angka bertanda % yang sama di source
 *                 (klaim persentase adalah eskalasi semantik, bukan format).
 * - tanggal     : token tahun ada di source.
 * - durasi      : ekuivalensi bulan ("6 bulan" ≡ "0,5 tahun").
 * - tool/sertifikasi/jabatan : word-boundary di source ternormalisasi
 *                 (tool memakai kelompok alias, mis. "Microsoft Excel" ≡ "excel").
 *
 * FLAG-ONLY: fungsi ini tidak pernah memperbaiki, menulis ulang, atau
 * memblokir apa pun — hanya melaporkan status per fakta.
 */
export function validateHardFacts(input: { rewrite: string; source: string }): ClaimReport {
  const normalizedSource = normalizeText(input.source)
  const sourceNumbers = new Set<string>()
  const sourcePercents = new Set<string>()
  const sourceYears = new Set<string>()
  const sourceMonths: number[] = []

  for (const fact of extractHardFacts(input.source)) {
    if (fact.type === 'persen') {
      fact.candidates.forEach(value => sourcePercents.add(canonical(value)))
    } else if (fact.type === 'uang' || fact.type === 'angka') {
      fact.candidates.forEach(value => sourceNumbers.add(canonical(value)))
    } else if (fact.type === 'tanggal') {
      sourceYears.add(String(fact.candidates[0]))
    } else if (fact.type === 'durasi' && fact.months !== undefined) {
      sourceMonths.push(fact.months)
    }
  }

  const findings: ClaimFinding[] = extractHardFacts(input.rewrite).map(fact => {
    let status: FactStatus
    let normalized: string

    if (fact.type === 'persen') {
      normalized = fact.candidates.map(value => `${value}%`).join('|')
      status = fact.candidates.some(value => sourcePercents.has(canonical(value)))
        ? 'fakta_dipertahankan'
        : 'butuh_bukti'
    } else if (fact.type === 'uang' || fact.type === 'angka') {
      normalized = fact.candidates.join('|')
      status = fact.candidates.some(value => sourceNumbers.has(canonical(value)))
        ? 'fakta_dipertahankan'
        : 'butuh_bukti'
    } else if (fact.type === 'tanggal') {
      normalized = String(fact.candidates[0] ?? '')
      status = sourceYears.has(normalized) ? 'fakta_dipertahankan' : 'butuh_bukti'
    } else if (fact.type === 'durasi') {
      normalized = fact.months !== undefined ? `${fact.months} bulan` : fact.raw
      status = fact.months !== undefined
        && sourceMonths.some(months => Math.abs(months - fact.months!) < 1e-6)
        ? 'fakta_dipertahankan'
        : 'butuh_bukti'
    } else {
      normalized = fact.term ?? ''
      status = aliasGroupFor(normalized).some(term => containsTerm(normalizedSource, term))
        ? 'fakta_dipertahankan'
        : 'butuh_bukti'
    }

    return {
      fact: fact.raw,
      type: fact.type,
      normalized,
      index: fact.index,
      length: fact.length,
      status,
    }
  })

  const dipertahankan = findings.filter(finding => finding.status === 'fakta_dipertahankan').length

  return {
    validatorVersion: CLAIM_VALIDATOR_VERSION,
    factsVersion: CLAIM_FACTS_VERSION,
    findings,
    summary: {
      total: findings.length,
      dipertahankan,
      butuhBukti: findings.length - dipertahankan,
    },
  }
}

// re-export supaya pemanggil Tahap 2 cukup impor dari satu modul validator.
export { escapeRegExp, extractHardFacts, normalizeText }
export type { ExtractedFact }
