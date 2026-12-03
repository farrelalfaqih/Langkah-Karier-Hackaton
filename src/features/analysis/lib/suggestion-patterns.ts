/**
 * SUGGESTION ENGINE FASE 2A — Pattern Library & Slot Filling.
 *
 * Pemilihan pattern DILAKUKAN KODE (deterministik dari hasil Q1-Q4),
 * AI HANYA mengisi slot sempit, dan teks akhir DIRANGKAI KODE — termasuk
 * semua teks peringatan dan estimasi waktu. AI tidak pernah menulis
 * kalimat saran utuh, sehingga saran konsisten dan mudah disanitasi.
 *
 * Estimasi waktu per pattern ditentukan di sini (kode), bukan oleh AI.
 */

const OUTPUT_VERB = /\b(?:menyusun|membuat|membangun|menghasilkan|menyelesaikan|merilis|menciptakan|mengembangkan|memigrasi|mengawasi|memimpin|merevisi|menyetujui|created|built|delivered|produced|developed|migrated)\b/gi
const OUTPUT_ARTIFACT = /\b(?:sop|standard operating procedure|dashboards?|dasbor|aplikasi|rekomendasi|laporan|dokumen|prototipe|prototype|platform|sistem|modul|panduan|prosedur|dataset|model|website|materi|kebijakan|register risiko|risk register|ad\/art|anggaran dasar|ctf training|report|application|app|policy|tool)\b/i
const SPECIFICITY = /\b(?:\d+|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:draf\s+)?(?:sop|standard operating procedure|dashboards?|dasbor|fitur|modul|halaman|laporan|dokumen|rekomendasi|aplikasi|sistem|prototipe|platform|dataset|reports?|apps?)\b|\b(?:berbasis|bernama|based on|power bi|power platform|looker|tableau|metabase)\b|\b(?:register risiko|risk register).{0,55}\b(?:mitigasi|prioritas|berprioritas|sop)\b|\b(?:dasbor|dashboard)[\w\s]{0,50}\bmenggunakan\s+(?:looker|power\s*bi|tableau|metabase)\b|\b(?:ctf training\s+volume\s+\d+|ad\/art|anggaran dasar)\b|\b(?:latency|latensi|response time|waktu respons)\b.{0,35}\b\d+(?:[.,]\d+)?\s*(?:ms|milliseconds?|detik|seconds?)\b/i
const NON_COMPLETED_PREFIX = /\b(?:untuk|agar|guna|akan|berencana|rencana|belum|tidak|bukan|mungkin|jika|seandainya|membantu|sedang|berupaya|menargetkan|target|proses)\s+(?:\w+\s+){0,2}$/i

function findExplicitOutputEvidence(source: string | null | undefined): string | null {
  if (!source) return null
  for (const match of source.matchAll(OUTPUT_VERB)) {
    const prefix = source.slice(Math.max(0, match.index - 45), match.index)
    if (NON_COMPLETED_PREFIX.test(prefix)) continue
    const sentence = source.slice(match.index).split(/[.!?;\n]/, 1)[0]
    const beforePurpose = sentence.split(/\b(?:untuk|agar|guna|in order to|so that)\b/i, 1)[0]
    const quote = beforePurpose.slice(0, 240).replace(/[\s,;:]+$/, '').trim()
    if (!OUTPUT_ARTIFACT.test(quote) || !SPECIFICITY.test(quote)) continue
    return quote
  }
  return null
}

function findExplicitAchievementEvidence(source: string | null | undefined): string | null {
  if (!source) return null
  for (const sentence of source.split(/[.!?;\n]/)) {
    const quote = sentence.trim()
    if (!/\b(?:meraih|mencapai|terpilih|memenangkan|menjadi finalis|achieved|selected|won)\b/i.test(quote)) continue
    if (!/\b(?:top\s?\d+|finalis|juara|penghargaan|award|\d+(?:[.,]\d+)?\s*\/\s*100)\b/i.test(quote)) continue
    if (/\b(?:akan|berencana|menargetkan|berharap|jika|seandainya)\b/i.test(quote)) continue
    return quote.slice(0, 700)
  }
  return null
}

export const SUGGESTION_PROMPT_VERSION = 'sugg-slot-4'

export const SUGGESTION_PATTERN_IDS = [
  'ASK_NUMBER',
  'FILL_BLANK',
  'BEFORE_AFTER',
  'NO_ACTION_NEEDED',
  'SUGGEST_LEARN',
  'ASK_OUTPUT',
  'CLARIFY_CONTRIBUTION',
  'CLARIFY_RELATION',
  'ASK_USAGE',
] as const

export type SuggestionPatternId = (typeof SUGGESTION_PATTERN_IDS)[number]

export type SuggestionMetricType = 'jumlah' | 'persen' | 'waktu'

/** Estimasi waktu perbaikan (menit) — ditentukan KODE per pattern. */
export const PATTERN_TIME_ESTIMATE_MINUTES: Record<SuggestionPatternId, number> = {
  ASK_NUMBER: 5,
  FILL_BLANK: 5,
  BEFORE_AFTER: 10,
  NO_ACTION_NEEDED: 0,
  SUGGEST_LEARN: 30,
  ASK_OUTPUT: 5,
  CLARIFY_CONTRIBUTION: 5,
  CLARIFY_RELATION: 5,
  ASK_USAGE: 5,
}

export interface SuggestionPatternInput {
  actionAda: boolean
  resultAda: boolean
  /** Q3 — muatan klaim AI ('A'|'B'|'C'|kombinasi|'none'|null). */
  muatan: string | null
  actionQuote: string | null
  resultQuote: string | null
  /**
   * Gap Role Fit (sinyal inti family belum terlihat) — dipakai hanya
   * bila entri tidak punya gap ARC (kabel ke report menyusul di Fase 2B).
   */
  roleFitGap?: boolean
  hasSiblingResult?: boolean
  objekKonkret?: boolean | null
  /**
   * Teks sumber UTUH unit ini (semua kalimat). Keluaran yang tertulis di
   * kalimat ke-2/ke-3 tetap terbaca, sehingga saran tidak menanyakan
   * ulang hal yang sudah ada di CV.
   */
  sourceText?: string | null
}

/**
 * Pemilih pattern deterministik (urutan = prioritas):
 *   1. Q2 kosong                       → ASK_NUMBER ("Berapa [X]?")
 *   2. Q2 umum — Q3 none               → BEFORE_AFTER bila ada kata
 *      tujuan (agar / in order to / so that), selain itu FILL_BLANK.
 *   3. Result terisi berMuatan         → NO_ACTION_NEEDED ("Sudah Kuat").
 *   4. Tanpa gap ARC + gap Role Fit    → SUGGEST_LEARN.
 *
 * Catatan: kata Inggris 'to' terlalu rapat (infinitif) sehingga versi
 * aman yang dipakai adalah frasa 'in order to' / 'so that'.
 */
export function selectSuggestionPattern(
  input: SuggestionPatternInput,
): SuggestionPatternId {
  if (!input.actionAda) return 'CLARIFY_CONTRIBUTION'
  const combinedSource = [input.actionQuote, input.resultQuote, input.sourceText]
    .filter((part): part is string => Boolean(part && part.trim().length > 0))
    .join(' ')
  if (findExplicitAchievementEvidence(combinedSource)) {
    return input.roleFitGap ? 'SUGGEST_LEARN' : 'NO_ACTION_NEEDED'
  }
  // Baca utuh: keluaran konkret di sourceText (termasuk kalimat ke-2/ke-3) berarti keluaran SUDAH ada.
  if (findExplicitOutputEvidence(input.sourceText)) {
    return hasExplicitUsage(combinedSource) ? 'NO_ACTION_NEEDED' : 'ASK_USAGE'
  }
  if (!input.resultAda && input.hasSiblingResult) return 'CLARIFY_RELATION'
  if (!input.resultAda) return 'ASK_OUTPUT'
  const explicitOutput = input.objekKonkret && findExplicitOutputEvidence(input.resultQuote)
  if ((explicitOutput || input.resultAda) && hasExplicitUsage(combinedSource)) {
    return 'NO_ACTION_NEEDED'
  }
  if (explicitOutput && (!input.muatan || input.muatan === 'none' ||
      hasTechnicalPerformanceMetric(input.resultQuote))) return 'ASK_USAGE'

  const muatanAda = Boolean(input.muatan && input.muatan !== 'none')
  if (!muatanAda) {
    if (
      findExplicitOutputEvidence(combinedSource)
      || /\b\d+\s+(?:staf|anggota|unit|sop|draf|dasbor|dashboard|platform|fitur|modul|proyek|klien|pasien|peserta)\b/i.test(combinedSource)
    ) {
      return hasExplicitUsage(combinedSource) ? 'NO_ACTION_NEEDED' : 'ASK_USAGE'
    }
    return hasPurposeClause(`${input.actionQuote ?? ''} ${input.resultQuote ?? ''}`)
      ? 'BEFORE_AFTER'
      : 'FILL_BLANK'
  }

  if (input.roleFitGap) return 'SUGGEST_LEARN'
  return 'NO_ACTION_NEEDED'
}

function hasPurposeClause(text: string): boolean {
  return /\bagar\b|\buntuk\s+memastikan\b|\bin order to\b|\bso that\b/i.test(text)
}

function hasTechnicalPerformanceMetric(text: string | null): boolean {
  return /\b(?:latency|latensi|response time|waktu respons)\b.{0,35}\b\d+(?:[.,]\d+)?\s*(?:ms|milliseconds?|detik|seconds?)\b/i.test(text ?? '')
}

export function hasExplicitUsage(text: string | null): boolean {
  const quote = text ?? ''
  if (/\b(?:to be used by|akan digunakan oleh|untuk digunakan oleh)\b/i.test(quote)) return false
  if (/\b(?:digunakan|dipakai|diadopsi)(?:\s+\w+){0,3}\s+oleh\b|\b(?:used|adopted)(?:\s+\w+){0,3}\s+by\b/i.test(quote)) return true
  // Penerima/pengguna/audiens eksplisit ("untuk klien ...", "kepada 10 mahasiswa", "dihadiri 200 peserta", "terhadap 14.500 pengguna", "di 5 unit organisasi")
  if (/\b(?:di\s+\d+\s+(?:unit\s+organisasi|unit\s+kerja|divisi|departemen|cabang|rumah\s+sakit|perusahaan|sekolah|kampus)|(?:mendukung|untuk\s+mendukung)\s+(?:evaluasi|pemantauan|operasional|proses\s+audit).{0,60}\b(?:di|pada|bagi|untuk)\s+(?:\d+\s+)?(?:unit|divisi|departemen|anggota|staf|organisasi)|untuk\s+(?:klien|tim|unit|divisi|pasien|pelanggan|mahasiswa|pengguna|perusahaan|manajer|pemilik\s+usaha)|kepada\s+\d*\s*(?:mahasiswa|pasien|pengguna|responden|peserta|klien|pelanggan)|(?:dihadiri|menghadirkan|diikuti(?:\s+oleh)?|terhadap)\s+(?:sekitar\s+)?\d[\d.,]*\+?\s*(?:peserta|pengguna|responden|mahasiswa|pasien|viewers?|pelanggan))\b/i.test(quote)) {
    return true
  }
  // Dampak terukur before-after atau persentase peningkatan/penurunan
  if (/\b(?:memangkas|menghemat|menurunkan|meningkatkan|penurunan|peningkatan)\b.{0,55}\b(?:\d[\d.,]*\s*%|\bdari\s+\d+|\bfrom\s+\d+)/i.test(quote)) {
    return true
  }
  return false
}

/** Placeholder netral per field slot — DIPAKAI KODE saat sanitasi. */
export const SLOT_NEUTRAL_PLACEHOLDERS = {
  objek: '[hasil yang kamu capai]',
  aksi: '[tulis aksi spesifik]',
  hasil: '[hasil yang kamu capai]',
} as const

export interface ComposedSuggestion {
  pertanyaan: string
  template: string
  rekomendasi?: string
}

export interface SuggestionSlots {
  metricType: SuggestionMetricType
  objek: string
  aksi: string | null
  hasil: string | null
}

const METRIC_WORD: Record<SuggestionMetricType, string> = {
  jumlah: 'jumlah',
  persen: 'persen',
  waktu: 'durasi',
}

/**
 * Kata ukur yang BUKAN benda terhitung: "Berapa jumlah akurasi model?"
 * janggal. Objek yang diawali kata ini ditanyakan langsung dengan
 * "Berapa ...?" tanpa kata "jumlah/persen/lama" di depannya.
 */
const MEASURE_HEAD = /^(?:akurasi|presisi|precision|recall|f1(?:-score)?|skor|score|nilai|kecepatan|latensi|latency|durasi|waktu|lama|efisiensi|tingkat|persentase|rasio|omzet|pendapatan|revenue|biaya|anggaran|keuntungan|laba|penghematan|kepuasan|engagement|performa|kualitas|ukuran|cakupan|jumlah|persen|total|rata-rata)\b/i

function metricQuestion(metricType: SuggestionMetricType, objek: string): string {
  const bare = objek.replace(/^(?:jumlah|total)\s+/i, '').trim() || objek
  if (MEASURE_HEAD.test(objek) && !/^(?:jumlah|total)\b/i.test(objek)) {
    return `Berapa ${objek} yang dicapai?`
  }
  if (metricType === 'persen') return `Berapa persen ${bare} yang tercapai?`
  if (metricType === 'waktu') return `Berapa lama ${bare}?`
  return `Berapa jumlah ${bare}?`
}

/** Label metrik pada template "[jumlah X]": hilangkan kata ukur yang redundan. */
function metricLabel(metricWord: string, objek: string): string {
  if (MEASURE_HEAD.test(objek)) return objek
  return `${metricWord} ${objek}`
}

function cleanClause(text: string | null | undefined, fallback: string): string {
  const cleaned = collapseWhitespace(text ?? '')
  return cleaned.length > 0 ? cleaned : fallback
}

/** Versi netral BEFORE_AFTER: buang klausa tujuan dari salinan kalimat. */
export function stripPurposeClause(text: string): string {
  return collapseWhitespace(text.replace(
    /\s*\b(agar|untuk)\b[\s,]*.*$|\s*\b(in order to|so that)\b.*$/i,
    '',
  )).replace(/[\s,;:]+$/, '')
}

export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * Rangkai teks saran akhir DARI KODE. NO_ACTION_NEEDED mengembalikan
 * null (entri sudah kuat — tidak ada kartu perbaikan).
 */
export function composeSuggestion(input: {
  patternId: SuggestionPatternId
  actionQuote: string | null
  resultQuote?: string | null
  /** Teks sumber utuh unit; dipakai agar keluaran di kalimat mana pun terbaca. */
  sourceText?: string | null
  slots: SuggestionSlots
}): ComposedSuggestion | null {
  const { patternId, slots } = input
  if (patternId === 'NO_ACTION_NEEDED') return null

  if (patternId === 'CLARIFY_CONTRIBUTION') {
    return {
      pertanyaan: 'Bagian pekerjaan apa yang kamu lakukan sendiri?',
      template: '[Jelaskan tindakan dan kontribusimu yang benar-benar dilakukan].',
    }
  }

  if (patternId === 'ASK_OUTPUT') {
    const aksi = cleanClause(input.actionQuote, '[Tulis tindakan spesifikmu]')
    return {
      pertanyaan: 'Apa yang selesai dibuat, berubah, atau dipakai dari pekerjaan ini?',
      rekomendasi: 'Tindakanmu sudah jelas. Jika ada hasilnya, sebutkan keluaran atau perubahan yang benar-benar terjadi. Angka tidak wajib; jangan menambahkan dampak yang belum diketahui.',
      template: `${aksi}. [Tulis hasil yang benar-benar terjadi, jika ada]`,
    }
  }

  if (patternId === 'ASK_USAGE') {
    const output = cleanClause(
      findExplicitOutputEvidence(input.sourceText) ?? input.resultQuote,
      '[keluaran yang sudah kamu tulis]',
    ).replace(/[.]+$/, '')
    const artifact = /\b(?:dashboard|dasbor)\b/i.test(output)
      ? 'dashboard'
      : /\b(?:sop|prosedur)\b/i.test(output)
        ? 'SOP'
        : /\b(?:aplikasi|application|app)\b/i.test(output)
          ? 'aplikasi'
          : 'hasil kerja ini'
    const artifactLabel = artifact === 'hasil kerja ini' ? artifact : `${artifact} ini`
    return {
      pertanyaan: `Siapa yang memakai ${artifactLabel}, dan untuk keperluan apa, jika kamu mengetahuinya?`,
      rekomendasi: `Keluaran${hasTechnicalPerformanceMetric(output) ? ' dan ukuran kinerja teknisnya' : ''} sudah tertulis. Jika memang diketahui, tambahkan pengguna atau keputusan/proses yang dibantu ${artifact}. Ini penguatan opsional; jangan mengarang dampak bisnis atau angka baru.`,
      template: output,
    }
  }

  if (patternId === 'CLARIFY_RELATION') {
    return {
      pertanyaan: 'Apakah pekerjaan ini menghasilkan keluaran tersendiri, atau mendukung hasil yang sudah kamu tulis pada poin lain?',
      template: '[Hubungkan tindakan dan hasil yang memang berkaitan, tanpa menambah fakta baru].',
    }
  }

  if (patternId === 'SUGGEST_LEARN') {
    return {
      pertanyaan: 'Sinyal inti role mana yang belum terlihat di CV-mu?',
      template: 'Tambahkan bukti pengalaman yang menyentuh [sinyal inti role yang belum terlihat].',
    }
  }

  const objek = cleanClause(slots.objek, SLOT_NEUTRAL_PLACEHOLDERS.objek)
  const metric = METRIC_WORD[slots.metricType]
  const pertanyaan = metricQuestion(slots.metricType, objek)
  // Angka di tindakan atau di sumber teks untuk objek yang sama sudah menjelaskan skala pekerjaan.
  // Jangan menanyakan ulang jumlah yang sudah tertulis (mis. 53 kontrol, 200 peserta, 5 manajer area).
  const combinedSource = `${input.actionQuote ?? ''} ${input.resultQuote ?? ''} ${input.sourceText ?? ''}`
  const hasNumberForObject = (/\b\d+(?:[.,]\d+)?\b/.test(input.actionQuote ?? '') || /\b\d+(?:[.,]\d+)?\b/.test(input.resultQuote ?? ''))
    || (objek !== SLOT_NEUTRAL_PLACEHOLDERS.objek && new RegExp(`\\b\\d[\\d.,]*\\+?\\s+${objek.split(/\\s+/)[0]?.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') ?? ''}`, 'i').test(combinedSource))
  if (hasNumberForObject && (patternId === 'ASK_NUMBER' || patternId === 'FILL_BLANK')) {
    const aksi = cleanClause(input.actionQuote, '[Tulis tindakan spesifikmu]')
    const written = collapseWhitespace(input.resultQuote ?? '')
    if (written.length > 0) {
      if (hasExplicitUsage(combinedSource)) return null
      return {
        pertanyaan: 'Siapa yang memakai hasil ini, dan untuk keperluan apa, jika kamu mengetahuinya?',
        rekomendasi: 'Keluaran sudah tertulis. Jika memang diketahui, tambahkan siapa yang memakainya atau proses apa yang terbantu. Ini opsional; jangan menambah angka atau dampak yang belum terjadi.',
        template: written.replace(/[.]+$/, ''),
      }
    }
    return {
      pertanyaan: 'Apa keluaran dari pekerjaan ini, atau bagaimana hasilnya digunakan?',
      template: `${aksi}. [Tambahkan keluaran atau penggunaan yang benar-benar terjadi, jika ada]`,
    }
  }

  if (patternId === 'ASK_NUMBER') {
    const aksi = cleanClause(input.actionQuote, '[Tulis aksi spesifik kamu]')
    return {
      pertanyaan,
      template: `${aksi} [${metricLabel(metric, objek)}]`,
    }
  }

  if (patternId === 'FILL_BLANK') {
    const aksi = cleanClause(slots.aksi, '[Tulis aksi spesifik kamu]')
    return {
      pertanyaan,
      template: `${aksi} [${metricLabel(metric, objek)}]`,
    }
  }

  // BEFORE_AFTER — versi netral: kalimat asli dipecah dari klausa tujuan.
  const before = cleanClause(input.actionQuote, '[Tulis aksi spesifik kamu]')
  const afterBase = stripPurposeClause(before) || before
  const hasil = cleanClause(slots.hasil ?? slots.objek, SLOT_NEUTRAL_PLACEHOLDERS.hasil)
  return {
    pertanyaan,
    template: `${before} → ${afterBase}, [${metricLabel(metric, hasil)}]`,
  }
}
