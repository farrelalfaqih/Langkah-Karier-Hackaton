import { newId } from './skd-admin'
import type { TryoutQuestion } from './schema'
import { resolveSubtopicInput } from './subtopics'

export type SkdImportResult = {
  valid: boolean
  errors: string[]
  questions: TryoutQuestion[]
}

const REQUIRED_HEADERS = [
  'topik',
  'pertanyaan',
  'opsi_a',
  'opsi_b',
  'opsi_c',
  'opsi_d',
  'opsi_e',
  'kunci',
  'poin_a',
  'poin_b',
  'poin_c',
  'poin_d',
  'poin_e',
  'pembahasan',
] as const

/**
 * Mendeteksi delimiter CSV/TSV berdasarkan baris pertama.
 */
function detectDelimiter(firstLine: string): string {
  const tabs = (firstLine.match(/\t/g) || []).length
  const semicolons = (firstLine.match(/;/g) || []).length
  const commas = (firstLine.match(/,/g) || []).length

  if (tabs >= semicolons && tabs >= commas && tabs > 0) return '\t'
  if (semicolons >= commas && semicolons > 0) return ';'
  return ','
}

/**
 * Parser CSV/TSV toleran terhadap sel bertanda kutip yang memuat baris baru.
 */
function parseDelimitedText(text: string): { rows: string[][]; delimiter: string } {
  // Buang BOM jika ada
  const clean = text.replace(/^\uFEFF/, '')
  const firstLineEnd = clean.indexOf('\n')
  const sample = firstLineEnd !== -1 ? clean.slice(0, firstLineEnd) : clean
  const delimiter = detectDelimiter(sample)

  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ''
  let insideQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]
    const nextChar = clean[i + 1]

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"'
        i++ // lewati karakter kutip kedua
      } else {
        insideQuotes = !insideQuotes
      }
    } else if (char === delimiter && !insideQuotes) {
      currentRow.push(currentField)
      currentField = ''
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++ // lewati \n
      }
      currentRow.push(currentField)
      currentField = ''
      // Hanya tambahkan baris yang tidak seluruhnya kosong
      if (currentRow.some((field) => field.trim().length > 0)) {
        rows.push(currentRow)
      }
      currentRow = []
    } else {
      currentField += char
    }
  }

  // Tambahkan field terakhir jika ada
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField)
    if (currentRow.some((field) => field.trim().length > 0)) {
      rows.push(currentRow)
    }
  }

  return { rows, delimiter }
}

/**
 * Parser utama impor soal SKD (CSV / TSV).
 * Menerapkan prinsip all-or-nothing: satu galat membatalkan seluruh impor.
 */
export function parseSkdImport(text: string, existingQuestions?: TryoutQuestion[]): SkdImportResult {
  const errors: string[] = []
  const questions: TryoutQuestion[] = []

  const trimmed = text.trim()
  if (!trimmed) {
    return { valid: false, errors: ['Teks atau file kosong.'], questions: [] }
  }

  const { rows } = parseDelimitedText(trimmed)
  if (rows.length === 0) {
    return { valid: false, errors: ['Tidak ada data yang dapat dibaca.'], questions: [] }
  }

  // Baris pertama adalah header
  const headerRow = rows[0]!.map((h) => h.toLowerCase().trim())
  const headerIndexes: Record<string, number> = {}
  const subtopicColIdx = headerRow.indexOf('subtopik')

  for (const req of REQUIRED_HEADERS) {
    const idx = headerRow.indexOf(req)
    if (idx === -1) {
      errors.push(`Header wajib "${req}" tidak ditemukan di baris pertama.`)
    } else {
      headerIndexes[req] = idx
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, questions: [] }
  }

  const existingPrompts = new Set((existingQuestions || []).map((q) => q.prompt.trim().toLowerCase()))
  const importedPrompts = new Set<string>()

  // Iterasi baris data (mulai baris ke-2, indeks visual 2)
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]!
    const rowNumber = r + 1

    const getField = (name: typeof REQUIRED_HEADERS[number]): string => {
      const idx = headerIndexes[name]!
      return (row[idx] ?? '').trim()
    }

    const topik = getField('topik').toLowerCase()
    const prompt = getField('pertanyaan')
    const rawSubtopic = subtopicColIdx !== -1 ? (row[subtopicColIdx] ?? '').trim().toLowerCase() : ''
    let subtopicSlug: string | undefined = undefined

    if (rawSubtopic) {
      const res = resolveSubtopicInput(rawSubtopic, topik)
      if (res.success) {
        subtopicSlug = res.subtopic.slug
      } else if (res.reason === 'ambiguous') {
        errors.push(`Baris ${rowNumber}: subtopik "${rawSubtopic}" ambigu. Harap gunakan awalan kelompok, contoh: ${res.candidates?.join(' atau ')}.`)
      } else if (res.reason === 'topic_mismatch') {
        errors.push(`Baris ${rowNumber}: subtopik "${rawSubtopic}" bukan bagian dari materi ${topik.toUpperCase()}.`)
      } else {
        errors.push(`Baris ${rowNumber}: subtopik "${rawSubtopic}" tidak dikenal.`)
      }
    }
    const optA = getField('opsi_a')
    const optB = getField('opsi_b')
    const optC = getField('opsi_c')
    const optD = getField('opsi_d')
    const optE = getField('opsi_e')
    const kunci = getField('kunci').toUpperCase()
    const poinA = getField('poin_a')
    const poinB = getField('poin_b')
    const poinC = getField('poin_c')
    const poinD = getField('poin_d')
    const poinE = getField('poin_e')
    const explanation = getField('pembahasan')

    // 1. Validasi topik
    if (!['twk', 'tiu', 'tkp'].includes(topik)) {
      errors.push(`Baris ${rowNumber}: topik harus twk/tiu/tkp (ditemukan "${topik || 'kosong'}").`)
    }

    // 2. Validasi pertanyaan
    if (!prompt) {
      errors.push(`Baris ${rowNumber}: pertanyaan tidak boleh kosong.`)
    } else {
      const promptKey = prompt.toLowerCase()
      if (importedPrompts.has(promptKey)) {
        errors.push(`Baris ${rowNumber}: pertanyaan duplikat dengan baris lain di berkas impor.`)
      } else if (existingPrompts.has(promptKey)) {
        errors.push(`Baris ${rowNumber}: pertanyaan duplikat dengan soal yang sudah ada di modul.`)
      }
      importedPrompts.add(promptKey)
    }

    // 3. Validasi opsi A-E
    const optionLabels = [optA, optB, optC, optD, optE]
    const optionLetters = ['A', 'B', 'C', 'D', 'E']
    optionLabels.forEach((lbl, idx) => {
      if (!lbl) {
        errors.push(`Baris ${rowNumber}: pilihan ${optionLetters[idx]} tidak boleh kosong.`)
      }
    })

    // 4. Validasi berdasarkan topik
    if (topik === 'twk' || topik === 'tiu') {
      if (!['A', 'B', 'C', 'D', 'E'].includes(kunci)) {
        errors.push(`Baris ${rowNumber}: kunci wajib A-E untuk ${topik.toUpperCase()} (ditemukan "${kunci || 'kosong'}").`)
      }

      const options = optionLabels.map((label, idx) => ({
        id: newId(),
        label,
        isCorrect: optionLetters[idx] === kunci,
        scoreValue: null,
      }))

      questions.push({
        id: newId(),
        topicSlug: topik,
        subtopicSlug,
        questionType: 'single_correct',
        prompt,
        explanation,
        options,
      })
    } else if (topik === 'tkp') {
      const rawPoints = [poinA, poinB, poinC, poinD, poinE]
      const parsedPoints: number[] = []

      for (let i = 0; i < 5; i++) {
        const val = Number(rawPoints[i])
        if (isNaN(val) || val < 1 || val > 5 || !Number.isInteger(val)) {
          errors.push(`Baris ${rowNumber}: nilai poin_${optionLetters[i]?.toLowerCase()} harus angka bulat antara 1 dan 5.`)
        } else {
          parsedPoints.push(val)
        }
      }

      const seenPoints = new Set<number>()
      for (const p of parsedPoints) {
        if (seenPoints.has(p)) {
          errors.push(`Baris ${rowNumber}: TKP punya dua opsi bernilai ${p} (nilai opsi harus 1-5 tanpa duplikat).`)
          break
        }
        seenPoints.add(p)
      }

      const options = optionLabels.map((label, idx) => ({
        id: newId(),
        label,
        isCorrect: false,
        scoreValue: parsedPoints[idx] ?? 1,
      }))

      questions.push({
        id: newId(),
        topicSlug: 'tkp',
        subtopicSlug,
        questionType: 'weighted_choice',
        prompt,
        explanation,
        options,
      })
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, questions: [] }
  }

  return { valid: true, errors: [], questions }
}

/**
 * Menghasilkan konten templat CSV standar SKD CPNS.
 */
export function generateSkdCsvTemplate(): string {
  const header = [
    'topik',
    'subtopik',
    'pertanyaan',
    'opsi_a',
    'opsi_b',
    'opsi_c',
    'opsi_d',
    'opsi_e',
    'kunci',
    'poin_a',
    'poin_b',
    'poin_c',
    'poin_d',
    'poin_e',
    'pembahasan',
  ].join(',')
  const sampleTwk = [
    'twk',
    'twk-pilar-negara',
    '"Apa makna sila pertama Pancasila dalam kehidupan berbangsa?"',
    '"Menjamin kebebasan beragama"',
    '"Menetapkan agama resmi tunggal"',
    '"Membatasi ibadah publik"',
    '"Mengabaikan nilai spiritual"',
    '"Mengharuskan keseragaman keyakinan"',
    'A',
    '', '', '', '', '',
    '"Sila pertama menjamin kemerdekaan tiap-tiap penduduk untuk memeluk agamanya masing-masing."',
  ].join(',')

  const sampleTkp = [
    'tkp',
    'tkp-pelayanan-publik',
    '"Ketika melihat rekan kerja kesulitan menyelesaikan tugas mendesak, sikap Anda:"',
    '"Menyelesaikan tugas sendiri dulu lalu membantunya jika waktu masih ada"',
    '"Langsung membantunya menyelesaikan tugas tersebut bersama-sama"',
    '"Memberikan saran teknis agar ia dapat menyelesaikannya lebih cepat"',
    '"Melaporkan kendala rekan kerja tersebut kepada atasan"',
    '"Fokus pada pekerjaan sendiri agar tidak ikut terlambat"',
    '',
    '4', '5', '3', '2', '1',
    '"Membantu secara proaktif tanpa mengabaikan tanggung jawab pribadi menunjukkan kerja sama yang tinggi."',
  ].join(',')

  return `${header}\n${sampleTwk}\n${sampleTkp}\n`
}
