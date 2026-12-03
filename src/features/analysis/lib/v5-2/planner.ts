import type {
  V52EntryAssessment,
  V52Finding,
  V52MinorFix,
  V52RoleFitResult,
  V52UniversalQuestionId,
  V52UserAction,
  V52UserActionType,
  V52UserQuestion,
} from '../../schemas/analysis-v5-2.schema'

/**
 * Temuan, Global Finding Aggregator, dan Plain-Language Action Planner V5.2
 * (master Bagian 15–21). Deterministik dan urutannya stabil. Teks tindakan memakai
 * kata-kata dari CV pengguna (label entry), bukan contoh khas profesi.
 */

// ---------- temuan ----------

export interface PlannerInput {
  entries: readonly V52EntryAssessment[]
  /** Hasil cek tulisan per entry (assessWriting). */
  writing: ReadonlyMap<string, { longParagraph: boolean; longBullets: number }>
  profile: {
    present: boolean
    wordCount: number
    isGeneric: boolean
    sentenceCount?: number
    /** Porsi rangkaian 3 kata profil yang juga ada di pengalaman (0–1). */
    repeatRatio?: number
  } | null
  skills: { listed: readonly string[]; provenNormalized: ReadonlySet<string> }
  documentHealth: { readable: boolean; warnings: readonly string[] }
  roleFit: V52RoleFitResult | null
  missingPeriodEntryIds: readonly string[]
  missingCertLabels?: readonly string[]
  /** Profil menyebut sudah lulus, padahal tanggal lulus masih di masa depan. */
  graduateConflict?: { endLabel: string } | null
  missingLanguageLevel?: boolean | null
  /** Metode yang tertulis di pengalaman tetapi belum ada di daftar keahlian. */
  unlistedSkills?: readonly string[]
}

const SEVERITY_RANK: Record<V52Finding['severity'], number> = { critical: 0, high: 1, medium: 2, low: 3 }

function finding(partial: Omit<V52Finding, 'id' | 'reliability' | 'sourceSpanIds'> & Partial<Pick<V52Finding, 'reliability' | 'sourceSpanIds'>>): V52Finding {
  return {
    id: `${partial.code}:${partial.entryIds.join(',') || 'global'}`,
    reliability: partial.reliability ?? 'deterministic',
    sourceSpanIds: partial.sourceSpanIds ?? [],
    ...partial,
  }
}

export const PROFILE_MAX_WORDS = 90
export const PROFILE_LONG_SENTENCES = 5
export const PROFILE_VERY_LONG_WORDS = 120
/** Rangkaian 3 kata yang sama persis; 0,3 sudah berarti sebagian besar kalimat disalin ulang. */
export const PROFILE_REPEAT_RATIO = 0.3
export const ORPHAN_SKILL_MIN = 3

export function buildFindings(input: PlannerInput): V52Finding[] {
  const findings: V52Finding[] = []

  if (!input.documentHealth.readable) {
    findings.push(finding({
      category: 'parse', code: 'poor_parse_order', severity: 'critical', entryIds: [],
      message: 'Sebagian isi CV tidak terbaca dengan baik oleh sistem.',
      fixHint: 'Ekspor ulang CV ke PDF dari Word, Google Docs, atau CV Builder.',
    }))
  }

  for (const entry of input.entries) {
    const primaryWeight = entry.isPrimary
    if (entry.evidenceClarity === 'unclear') {
      findings.push(finding({
        category: 'contribution', code: 'unclear_contribution', severity: primaryWeight ? 'high' : 'medium',
        entryIds: [entry.entryId], sourceSpanIds: entry.arc.action.sourceSpanIds,
        message: 'Kontribusi pribadi belum terlihat.', fixHint: 'Jelaskan bagian yang kamu kerjakan sendiri.',
      }))
      continue
    }
    if (entry.missingParts.includes('result') && entry.missingParts.includes('context')) {
      findings.push(finding({
        category: 'evidence', code: 'missing_result', severity: primaryWeight ? 'medium' : 'low',
        entryIds: [entry.entryId], sourceSpanIds: entry.arc.action.sourceSpanIds,
        message: 'Hasil dan cakupan pekerjaan belum terlihat.', fixHint: 'Tambahkan hasil atau cakupan jika tersedia.',
      }))
    } else if (entry.missingParts.includes('result') && entry.evidenceClarity !== 'clear') {
      findings.push(finding({
        category: 'evidence', code: 'missing_result', severity: 'low',
        entryIds: [entry.entryId], sourceSpanIds: entry.arc.action.sourceSpanIds,
        message: 'Hasil pekerjaan belum terlihat.', fixHint: 'Tambahkan apa yang dihasilkan jika tersedia.',
      }))
    }
    if (entry.arc.results.some((result) => result.type === 'impact' && result.reliability === 'semantic_inference')) {
      findings.push(finding({
        category: 'credibility', code: 'unverified_impact', severity: 'medium',
        entryIds: [entry.entryId], reliability: 'semantic_inference',
        message: 'Ada klaim hasil yang tidak tertulis langsung di CV.', fixHint: 'Pastikan klaim itu benar, atau lunakkan.',
      }))
    }
  }

  for (const entry of input.entries) {
    const writing = input.writing.get(entry.entryId)
    if (writing?.longParagraph) {
      findings.push(finding({
        category: 'readability', code: 'long_paragraph', severity: entry.isPrimary ? 'medium' : 'low',
        entryIds: [entry.entryId], message: 'Ditulis sebagai paragraf panjang.', fixHint: 'Pecah menjadi 2–4 bullet.',
      }))
    } else if (writing && writing.longBullets > 0) {
      findings.push(finding({
        category: 'readability', code: 'long_bullet', severity: 'low',
        entryIds: [entry.entryId], message: 'Ada bullet yang terlalu panjang.', fixHint: 'Ringkas menjadi satu gagasan per bullet.',
      }))
    }
  }

  const profile = input.profile
  const profileTooLong = Boolean(profile?.present && profile.wordCount > PROFILE_MAX_WORDS)
  const profileRepeats = Boolean(profile?.present && (profile.repeatRatio ?? 0) >= PROFILE_REPEAT_RATIO)
  if (profile && profileTooLong) {
    const veryLong = profile.wordCount > PROFILE_VERY_LONG_WORDS || (profile.sentenceCount ?? 0) >= PROFILE_LONG_SENTENCES
    findings.push(finding({
      category: 'profile', code: 'profile_too_long', severity: veryLong ? 'medium' : 'low', entryIds: [],
      message: `Profil berisi ${profile.wordCount} kata${profile.sentenceCount ? ` dalam ${profile.sentenceCount} kalimat` : ''}.`,
      fixHint: 'Ringkas menjadi 3–4 baris.',
    }))
  }
  if (profileRepeats) {
    findings.push(finding({
      category: 'profile', code: 'profile_repeats_experience', severity: 'low', entryIds: [],
      message: 'Sebagian besar isi profil mengulang kalimat di bagian pengalaman.',
      fixHint: 'Biarkan detailnya di Pengalaman; profil cukup berisi ringkasan.',
    }))
  }
  if (profile?.present && !profileTooLong && !profileRepeats && profile.isGeneric) {
    findings.push(finding({
      category: 'profile', code: 'generic_profile', severity: 'low', entryIds: [], reliability: 'semantic_inference',
      message: 'Profil masih umum.', fixHint: 'Sebutkan bidang dan kekuatan utama yang terlihat dari pengalamanmu.',
    }))
  }

  const orphans = input.skills.listed.filter((skill) => !input.skills.provenNormalized.has(skill.toLowerCase().trim()))
  if (orphans.length >= ORPHAN_SKILL_MIN) {
    findings.push(finding({
      category: 'evidence', code: 'orphan_skill', severity: 'low', entryIds: [],
      message: `${orphans.length} skill belum terlihat dipakai di pengalaman: ${orphans.slice(0, 4).join(', ')}${orphans.length > 4 ? ', …' : ''}.`,
      fixHint: 'Tunjukkan skill itu di pengalaman, atau pertimbangkan menghapusnya.',
    }))
  }

  if (input.missingPeriodEntryIds.length > 0) {
    findings.push(finding({
      category: 'completeness', code: 'missing_period', severity: 'low', entryIds: [...input.missingPeriodEntryIds],
      message: 'Periode pengalaman belum tercantum.', fixHint: 'Tambahkan bulan dan tahun mulai serta selesai.',
    }))
  }

  if ((input.missingCertLabels?.length ?? 0) > 0) {
    const labels = input.missingCertLabels!
    findings.push(finding({
      category: 'completeness', code: 'missing_cert_year', severity: 'low', entryIds: [],
      message: `Tahun terbit belum tercantum pada ${labels.length === 1 ? 'sertifikasi' : `${labels.length} sertifikasi`}: ${labels.slice(0, 4).join(', ')}${labels.length > 4 ? ', …' : ''}.`,
      fixHint: 'Tambahkan tahun terbit atau masa berlaku di samping nama sertifikasi.',
    }))
  }

  if (input.graduateConflict) {
    findings.push(finding({
      category: 'consistency', code: 'status_date_conflict', severity: 'medium', entryIds: [],
      message: `Profil menyebut kamu sudah lulus, tetapi pendidikan tercatat selesai ${input.graduateConflict.endLabel}.`,
      fixHint: `Tulis "mahasiswa tingkat akhir" atau "perkiraan lulus ${input.graduateConflict.endLabel}", atau perbarui tanggalnya jika kamu sudah lulus.`,
    }))
  }

  if (input.missingLanguageLevel) {
    findings.push(finding({
      category: 'completeness', code: 'missing_language_level', severity: 'low', entryIds: [],
      message: 'Level kemampuan bahasa belum ditulis.',
      fixHint: 'Tulis levelnya, misalnya "Inggris (profesional)" atau skor TOEFL/IELTS jika ada.',
    }))
  }

  // Bila skill di daftar belum terlihat dipakai, nama skill dan teks pengalaman kemungkinan beda
  // bahasa atau istilah; saran "tambahkan ke Keahlian" bisa bertentangan, jadi tidak ditampilkan.
  if ((input.unlistedSkills?.length ?? 0) > 0 && orphans.length < ORPHAN_SKILL_MIN) {
    findings.push(finding({
      category: 'evidence', code: 'unlisted_skill', severity: 'low', entryIds: [],
      message: `Keahlian yang terlihat di pengalaman tetapi belum ada di daftar: ${input.unlistedSkills!.join(', ')}.`,
      fixHint: 'Pertimbangkan menambahkannya ke bagian Keahlian.',
    }))
  }

  if (input.roleFit && !input.roleFit.tooBroad) {
    const gaps = input.roleFit.requirements.filter((req) => req.importance === 'required' && req.match === 'not_shown')
    if (gaps.length > 0) {
      findings.push(finding({
        category: 'relevance', code: 'target_gap', severity: input.roleFit.source === 'job_description' ? 'medium' : 'low',
        entryIds: [], message: 'Beberapa kebutuhan posisi belum terlihat di CV.',
        fixHint: 'Tonjolkan pengalaman yang berkaitan, jika memang ada.',
      }))
    }
  }

  return findings.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.id.localeCompare(b.id))
}

// ---------- tindakan ----------

const CODE_TO_ACTION: Record<string, V52UserActionType> = {
  poor_parse_order: 'tidy',
  long_paragraph: 'tidy',
  long_bullet: 'tidy',
  profile_too_long: 'tidy',
  unclear_contribution: 'clarify',
  generic_profile: 'clarify',
  missing_result: 'strengthen',
  unverified_impact: 'strengthen',
  orphan_skill: 'strengthen',
  missing_period: 'complete',
  missing_cert_year: 'complete',
  target_gap: 'align',
  profile_repeats_experience: 'tidy',
  status_date_conflict: 'clarify',
  missing_language_level: 'complete',
  unlisted_skill: 'complete',
}

/** Temuan yang digabung menjadi satu tindakan (kode → kode kelompok). */
const ACTION_GROUP: Record<string, string> = {
  profile_repeats_experience: 'profile_too_long',
}

const ORG_LABEL_MAX = 48
const ADMIN_LOCATION_SUFFIX = /\s*[-–—]\s*(?:kota\s+adm\.?|kota|kab\.?|kabupaten|prov\.?|provinsi|kec\.?|indonesia)\b.*$/i

function compactOrganizationName(rawOrg: string, label: string): string {
  const cleaned = rawOrg.replace(ADMIN_LOCATION_SUFFIX, '').trim()
  const org = cleaned.length >= 3 ? cleaned : rawOrg
  if (org.length <= ORG_LABEL_MAX) return org

  const acronym = org.match(/\(([A-Z][A-Za-z0-9&]{1,12})\)/)?.[1]
  if (acronym && !label.toLowerCase().includes(acronym.toLowerCase())) {
    return acronym
  }

  const beforeComma = org.split(',')[0]?.trim() ?? ''
  if (beforeComma.length >= 4 && beforeComma.length <= ORG_LABEL_MAX) {
    return beforeComma
  }

  const slice = org.slice(0, ORG_LABEL_MAX - 1)
  const lastSpace = slice.lastIndexOf(' ')
  return `${(lastSpace >= Math.floor(ORG_LABEL_MAX * 0.5) ? slice.slice(0, lastSpace) : slice).trimEnd()}…`
}

/** "Ketua (KSM Cyber Security UPN Veteran Jakarta)"; bersihkan sufiks lokasi, akronim, & cegah tanda kurung ganda. */
export function entryDisplayLabel(entry: Pick<V52EntryAssessment, 'label' | 'organization'>): string {
  const rawOrg = entry.organization?.trim()
  if (!rawOrg || entry.label.toLowerCase().includes(rawOrg.toLowerCase())) return entry.label
  const shortOrg = compactOrganizationName(rawOrg, entry.label)
  if (entry.label.toLowerCase().includes(shortOrg.toLowerCase())) return entry.label
  return entry.label.trim().endsWith(')')
    ? `${entry.label} — ${shortOrg}`
    : `${entry.label} (${shortOrg})`
}

export function humanizeUserJargon(text: string): string {
  if (!text) return text
  return text.replace(/\bJD\b/g, 'deskripsi lowongan')
}

export function cleanHrConclusion(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return text
  const stripped = trimmed
    .replace(/^(?:["“']?(?:tanpa|karena\s+(?:tidak|belum)\s+ada)\s+(?:jd|deskripsi\s+lowongan|lowongan\s+spesifik)["”']?[,:\s]+(?:penilaian\s+ini\s+bersifat\s+(?:perkiraan|estimasi)\s+umum[^.]*\.\s*)?)/i, '')
    .replace(/^(?:karena\s+(?:tidak|belum)\s+ada\s+(?:jd|deskripsi\s+lowongan|lowongan\s+spesifik)[^.]*\.\s*)/i, '')
    .trim()
  const resolved = stripped || trimmed
  const humanized = humanizeUserJargon(resolved)
  return humanized.charAt(0).toUpperCase() + humanized.slice(1)
}

export function stripStrengthEvidencePrefix(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return text
  const withoutPrefix = trimmed.replace(
    /^(?:bukti(?:\s+(?:nyata|konkret|thesis|skripsi|proyek|pengalaman|aktivitas|di\s+cv))?\s*:\s*)/i,
    '',
  ).trim()
  const strippedPrefix = withoutPrefix !== trimmed
  let cleaned = withoutPrefix || trimmed
  const fullQuoted = cleaned.match(/^["“](.+)["”]([.!?]?)$/)
  if (fullQuoted) {
    const inner = fullQuoted[1]!.trim()
    cleaned = `${inner}${fullQuoted[2] || (/[.!?]$/.test(inner) ? '' : '.')}`
  } else if (strippedPrefix) {
    const leadingQuoted = cleaned.match(/^["“]([^"”]+)["”]\s+(.+)$/)
    if (leadingQuoted) {
      cleaned = `${leadingQuoted[1]!.trim()} ${leadingQuoted[2]!.trim()}`
    }
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

/**
 * Judul tindakan untuk ditampilkan. Hasil lama menyimpan "Rapikan: …"; awalan jenis
 * dilebur supaya tidak tampil dobel dengan label jenis.
 */
export function actionDisplayTitle(title: string): string {
  const match = title.match(/^(Rapikan|Perjelas|Perkuat|Lengkapi|Sesuaikan):\s+(.*)$/)
  if (!match) return title
  const rest = match[2]!
  return /^[A-Z]/.test(rest) ? rest : `${match[1]} ${rest}`
}

export const ACTION_TYPE_LABEL: Record<V52UserActionType, string> = {
  tidy: 'Rapikan',
  clarify: 'Perjelas',
  strengthen: 'Perkuat',
  complete: 'Lengkapi',
  align: 'Sesuaikan',
}

function quoteList(labels: string[]): string {
  const quoted = labels.map((label) => `"${label}"`)
  if (quoted.length <= 1) return quoted[0] ?? ''
  return `${quoted.slice(0, -1).join(', ')} dan ${quoted[quoted.length - 1]}`
}

function entriesPhrase(count: number): string {
  return count === 1 ? 'satu pengalaman' : `${count} pengalaman`
}

function actionText(
  code: string,
  labels: string[],
  items: readonly V52Finding[] = [],
): Pick<V52UserAction, 'title' | 'finding' | 'instruction' | 'reason' | 'actionButton' | 'inputRequired'> {
  const list = quoteList(labels)
  const n = labels.length
  const codes = new Set(items.map((item) => item.code))
  switch (code) {
    case 'poor_parse_order':
      return {
        title: 'Rapikan dokumen CV', finding: 'Sebagian isi CV tidak terbaca dengan baik oleh sistem.',
        instruction: 'Ekspor ulang CV ke PDF dari Word, Google Docs, atau CV Builder, lalu analisis lagi.',
        reason: 'Sistem rekrutmen juga bisa gagal membaca bagian yang sama.', actionButton: 'skip', inputRequired: false,
      }
    case 'long_paragraph':
      return {
        title: `Rapikan ${entriesPhrase(n)} menjadi bullet`, finding: `${list} masih ditulis sebagai paragraf panjang.`,
        instruction: 'Pecah menjadi 2–4 bullet, satu kontribusi utama per bullet.',
        reason: 'Perekrut lebih cepat menemukan kontribusimu dalam bentuk bullet.', actionButton: 'view_draft', inputRequired: false,
      }
    case 'long_bullet':
      return {
        title: 'Ringkas bullet yang terlalu panjang', finding: `Ada bullet yang terlalu panjang di ${list}.`,
        instruction: 'Jadikan satu gagasan per bullet dan buang kata yang tidak menambah informasi.',
        reason: 'Bullet pendek lebih mudah dipindai.', actionButton: 'view_draft', inputRequired: false,
      }
    case 'profile_too_long': {
      const tooLong = items.find((item) => item.code === 'profile_too_long')
      const repeats = codes.has('profile_repeats_experience')
      const finding = [
        tooLong ? tooLong.message.replace(/^Profil/, 'Profilmu') : 'Profilmu',
        repeats ? (tooLong ? 'Sebagian besar isinya mengulang kalimat di bagian pengalaman.' : 'sebagian besar mengulang kalimat di bagian pengalaman.') : '',
      ].filter(Boolean).join(' ')
      return {
        title: 'Ringkas profil', finding,
        instruction: 'Cukup 3–4 baris: siapa kamu, 1–2 bukti terkuat, dan posisi yang dituju. Biarkan detailnya di bagian Pengalaman.',
        reason: 'Profil dibaca paling awal dan biasanya hanya sekilas.', actionButton: 'skip', inputRequired: false,
      }
    }
    case 'status_date_conflict': {
      const item = items.find((entry) => entry.code === 'status_date_conflict')
      return {
        title: 'Perjelas status kelulusan', finding: item?.message ?? 'Status kelulusan di profil tidak cocok dengan tanggal pendidikan.',
        instruction: item?.fixHint ?? 'Samakan status di profil dengan tanggal pendidikan.',
        reason: 'Perekrut memeriksa kecocokan status dan tanggal; ketidakcocokan mengurangi kepercayaan.', actionButton: 'skip', inputRequired: false,
      }
    }
    case 'missing_language_level':
      return {
        title: 'Lengkapi level bahasa', finding: 'Level kemampuan bahasa belum ditulis.',
        instruction: 'Tulis levelnya, misalnya "Inggris (profesional)", atau skor TOEFL/IELTS jika ada.',
        reason: 'Level bahasa sering menjadi syarat posisi.', actionButton: 'complete_data', inputRequired: true,
      }
    case 'unlisted_skill': {
      const item = items.find((entry) => entry.code === 'unlisted_skill')
      return {
        title: 'Lengkapi daftar keahlian', finding: item?.message ?? 'Ada keahlian di pengalaman yang belum ada di daftar.',
        instruction: 'Tambahkan keahlian yang memang kamu pakai ke bagian Keahlian.',
        reason: 'Daftar keahlian sering dipindai lebih dulu oleh perekrut dan sistem.', actionButton: 'skip', inputRequired: false,
      }
    }
    case 'unclear_contribution':
      return {
        title: `Perjelas kontribusimu di ${entriesPhrase(n)}`, finding: `Di ${list}, peranmu sendiri belum terlihat.`,
        instruction: 'Tulis apa yang kamu kerjakan sendiri dan bagaimana caranya, bukan hanya nama posisi atau tugas tim.',
        reason: 'Perekrut menilai apa yang kamu lakukan, bukan hanya jabatanmu.', actionButton: 'complete_data', inputRequired: true,
      }
    case 'generic_profile':
      return {
        title: 'Perjelas profil', finding: 'Profilmu masih umum.',
        instruction: 'Sebutkan bidang dan kekuatan utama yang memang terlihat dari pengalamanmu.',
        reason: 'Profil yang spesifik membantu perekrut memahami arahmu.', actionButton: 'skip', inputRequired: false,
      }
    case 'missing_result':
      return {
        title: `Perkuat hasil di ${entriesPhrase(n)}`, finding: `Kamu sudah menjelaskan aktivitas di ${list}, tetapi hasilnya belum terlihat.`,
        instruction: 'Jika tersedia, tambahkan apa yang dihasilkan, siapa yang memakainya, atau ukuran yang bisa kamu bagikan.',
        reason: 'Hasil membuat kontribusimu lebih mudah dipercaya.', actionButton: 'complete_data', inputRequired: true,
      }
    case 'unverified_impact':
      return {
        title: 'Pastikan klaim hasil', finding: `Ada klaim hasil di ${list} yang tidak tertulis langsung di CV.`,
        instruction: 'Pastikan klaim itu benar dan bisa kamu jelaskan saat interview, atau lunakkan kalimatnya.',
        reason: 'Klaim yang tidak bisa dijelaskan mengurangi kepercayaan.', actionButton: 'view_evidence', inputRequired: false,
      }
    case 'orphan_skill':
      return {
        title: 'Perkuat bukti skill', finding: 'Beberapa skill di daftarmu belum terlihat dipakai di pengalaman.',
        instruction: 'Tunjukkan skill itu di pengalaman yang memakainya, atau pertimbangkan menghapusnya dari daftar.',
        reason: 'Skill yang terlihat dipakai lebih meyakinkan.', actionButton: 'skip', inputRequired: false,
      }
    case 'missing_period':
      return {
        title: 'Lengkapi periode pengalaman', finding: `Periode ${list} belum tercantum.`,
        instruction: 'Tambahkan bulan dan tahun mulai serta selesai.',
        reason: 'Periode membantu perekrut memahami lama pengalamanmu.', actionButton: 'complete_data', inputRequired: true,
      }
    case 'missing_cert_year':
      return {
        title: 'Lengkapi tahun sertifikasi',
        finding: items.find((item) => item.code === 'missing_cert_year')?.message ?? 'Ada sertifikasi yang belum mencantumkan tahun terbit atau masa berlaku.',
        instruction: 'Cantumkan tahun terbit (dan masa berlaku jika ada) di samping setiap sertifikasi.',
        reason: 'Tahun terbit membantu perekrut memastikan sertifikasimu masih relevan.', actionButton: 'complete_data', inputRequired: true,
      }
    case 'target_gap':
      return {
        title: 'Sesuaikan dengan target posisi', finding: 'Beberapa kebutuhan posisi belum terlihat di CV.',
        instruction: 'Jika kamu punya pengalaman yang berkaitan, tonjolkan di bagian pengalaman utama.',
        reason: 'Perekrut mencari bukti yang sesuai kebutuhan posisi.', actionButton: 'view_evidence', inputRequired: false,
      }
    default:
      return {
        title: 'Perbaiki bagian ini', finding: 'Ada bagian yang bisa diperbaiki.', instruction: 'Periksa bagian terkait.',
        reason: 'Perbaikan kecil membuat CV lebih mudah dibaca.', actionButton: 'skip', inputRequired: false,
      }
  }
}

const QUESTION_TEXT: Record<V52UniversalQuestionId, string> = {
  action_own_part: 'Bagian mana yang kamu kerjakan sendiri?',
  action_method: 'Bagaimana caranya, atau alat apa yang kamu gunakan?',
  context_who: 'Untuk siapa pekerjaan ini dilakukan?',
  context_scope: 'Seberapa besar cakupannya?',
  result_output: 'Apa yang dihasilkan dari pekerjaan ini?',
  result_usage: 'Apakah hasilnya dipakai? Oleh siapa?',
  result_measure: 'Adakah ukuran yang bisa kamu bagikan, seperti jumlah, waktu, atau perbandingan sebelum dan sesudah?',
  result_recognition: 'Apakah ada penghargaan, seleksi, atau umpan balik formal?',
}

export function buildQuestions(entry: V52EntryAssessment): V52UserQuestion[] {
  return entry.questionIds.slice(0, 2).map((id) => ({
    id,
    entryId: entry.entryId,
    text: `"${entry.label}": ${QUESTION_TEXT[id]}`,
  }))
}

function buildExamplePattern(code: string, labels: string[], cvLanguage: 'id' | 'en' = 'id'): string | null {
  const firstLabel = labels[0] ?? 'pengalaman ini'
  switch (code) {
    case 'unclear_contribution':
      return `Pola ARC untuk "${firstLabel}": "[Kata kerja aktif bagianmu sendiri, mis. Menyusun / Melayani / Mengelola] [objek pekerjaan] menggunakan [cara/alat kerja] untuk [pihak atau cakupan], menghasilkan [keluaran nyata yang selesai]."`
    case 'missing_result':
      return `Tambahkan bukti keluaran atau cakupan di akhir poin "${firstLabel}": "... untuk [jumlah berkas / penerima layanan / unit / frekuensi], menghasilkan [dokumen / layanan / perubahan kerja nyata]."`
    case 'generic_profile':
      return 'Pola 3 kalimat profil: "[Peran/latar belakangmu] dengan fokus di bidang [bidang tujuan]. Berpengalaman dalam [1–2 aktivitas nyata terkuat dari CV-mu] pada [konteks instansi/kegiatan]. Siap berkontribusi dalam [fokus tanggung jawab posisi tujuan]."'
    case 'missing_period':
      return cvLanguage === 'en'
        ? 'Contoh format periode konsisten: "Jan 2025 – Apr 2025" atau "Aug 2024 – Present".'
        : 'Contoh format periode konsisten: "Jan 2025 – Apr 2025" atau "Agu 2024 – Sekarang".'
    case 'missing_cert_year':
      return 'Contoh penulisan lengkap: "[Nama Sertifikasi] — [Lembaga Penerbit] (2025, berlaku s.d. 2028)" atau "(2025)".'
    case 'missing_language_level':
      return cvLanguage === 'en'
        ? 'Contoh penulisan jelas: "Indonesian (native), English (Intermediate / Professional)".'
        : 'Contoh penulisan jelas: "Bahasa Indonesia (penutur asli), Bahasa Inggris (kerja profesional / skor TOEFL 550)".'
    default:
      return null
  }
}

export const MAX_PRIORITIES = 3

/**
 * Global Finding Aggregator + Action Planner. Temuan dengan kode (atau kelompok) sama digabung
 * jadi satu tindakan. Maksimal 3, tidak dipaksa. Temuan `low` hanya jadi tindakan utama jika tidak
 * ada yang lebih penting; sisanya tampil sebagai "Perbaikan kecil" (planMinorFixes).
 */
export function planActions(
  findings: readonly V52Finding[],
  entries: readonly V52EntryAssessment[],
  options?: { cvLanguage?: 'id' | 'en' },
): V52UserAction[] {
  const entryById = new Map(entries.map((entry) => [entry.entryId, entry]))
  const groups = new Map<string, V52Finding[]>()
  for (const item of findings) {
    if (!CODE_TO_ACTION[item.code]) continue
    const key = ACTION_GROUP[item.code] ?? item.code
    groups.set(key, [...(groups.get(key) ?? []), item])
  }

  const candidates = [...groups.entries()].map(([code, items]) => {
    const severity = Math.min(...items.map((item) => SEVERITY_RANK[item.severity]))
    const entryIds = [...new Set(items.flatMap((item) => item.entryIds))]
    const touchesPrimary = entryIds.some((id) => entryById.get(id)?.isPrimary)
    return { code, items, severity, entryIds, touchesPrimary }
  })
  candidates.sort((a, b) =>
    a.severity - b.severity
    || Number(b.touchesPrimary) - Number(a.touchesPrimary)
    || b.entryIds.length - a.entryIds.length
    || a.code.localeCompare(b.code))

  // Ada temuan penting: temuan `low` tidak dijadikan tindakan utama (masuk Perbaikan kecil).
  // Hanya temuan `low`: maksimal 2, supaya CV yang sudah bagus tidak terasa penuh masalah.
  const hasImportant = candidates.some((candidate) => candidate.severity <= SEVERITY_RANK.medium)
  const maxTotal = hasImportant ? MAX_PRIORITIES : 2
  const chosen: typeof candidates = []
  const typeCount = new Map<V52UserActionType, number>()
  for (const candidate of candidates) {
    if (chosen.length >= maxTotal) break
    if (hasImportant && candidate.severity === SEVERITY_RANK.low) continue
    const type = CODE_TO_ACTION[candidate.code]!
    if ((typeCount.get(type) ?? 0) >= 2) continue
    chosen.push(candidate)
    typeCount.set(type, (typeCount.get(type) ?? 0) + 1)
  }

  return chosen.map((candidate) => {
    const type = CODE_TO_ACTION[candidate.code]!
    const relatedEntries = candidate.entryIds.map((id) => entryById.get(id)).filter((entry): entry is V52EntryAssessment => Boolean(entry))
    const labels = relatedEntries.map(entryDisplayLabel)
    const text = actionText(candidate.code, labels, candidate.items)
    const questions = text.inputRequired ? relatedEntries.flatMap(buildQuestions).slice(0, 2) : []
    return {
      id: `action:${candidate.code}`,
      type,
      ...text,
      entryIds: candidate.entryIds,
      findingCodes: [...new Set(candidate.items.map((item) => item.code))],
      optionalQuestions: questions,
      examplePattern: buildExamplePattern(candidate.code, labels, options?.cvLanguage ?? 'id'),
      contextNote: null,
    }
  })
}

export const MAX_MINOR_FIXES = 5

const MINOR_CATEGORY_ORDER: Record<V52Finding['category'], number> = {
  consistency: 0, completeness: 1, profile: 2, evidence: 3, readability: 4,
  contribution: 5, credibility: 6, relevance: 7, parse: 8, privacy: 9,
}

function minorFixText(code: string, items: readonly V52Finding[], labels: string[]): string {
  const list = quoteList(labels)
  const first = items[0]!
  switch (code) {
    case 'long_paragraph': return `Pecah ${list} menjadi 2–4 bullet.`
    case 'long_bullet': return `Ringkas bullet yang terlalu panjang di ${list}.`
    case 'profile_too_long': return 'Ringkas profil menjadi 3–4 baris; biarkan detailnya di bagian Pengalaman.'
    case 'generic_profile': return 'Buat profil lebih spesifik: sebutkan bidang dan kekuatan utama yang terlihat dari pengalamanmu.'
    case 'unclear_contribution': return `Perjelas bagian yang kamu kerjakan sendiri di ${list}.`
    case 'missing_result': return `Tambahkan hasil kerja di ${list}, jika tersedia.`
    case 'unverified_impact': return `Pastikan klaim hasil di ${list} benar dan bisa kamu jelaskan.`
    case 'missing_period': return `Tambahkan periode (bulan dan tahun) untuk ${list}.`
    case 'missing_cert_year': return `${first.message} ${first.fixHint}`
    case 'orphan_skill': return `${first.message} Tunjukkan di pengalaman, atau hapus dari daftar.`
    case 'unlisted_skill': return first.message.replace('Keahlian yang terlihat di pengalaman tetapi belum ada di daftar:', 'Pertimbangkan menambahkan ke Keahlian:')
    default: return `${first.message} ${first.fixHint}`.trim()
  }
}

/**
 * "Perbaikan kecil": temuan yang tidak masuk tindakan utama, satu baris per kode, maksimal 5.
 * Urutan: konsistensi, kelengkapan, profil, keahlian, lalu format.
 */
export function planMinorFixes(
  findings: readonly V52Finding[],
  priorities: readonly V52UserAction[],
  entries: readonly V52EntryAssessment[],
): V52MinorFix[] {
  const entryById = new Map(entries.map((entry) => [entry.entryId, entry]))
  const covered = new Set(priorities.flatMap((action) => action.findingCodes))
  const groups = new Map<string, V52Finding[]>()
  for (const item of findings) {
    if (item.severity === 'critical' || covered.has(item.code)) continue
    const key = ACTION_GROUP[item.code] ?? item.code
    if (covered.has(key)) continue
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups.entries()]
    .sort(([, a], [, b]) =>
      MINOR_CATEGORY_ORDER[a[0]!.category] - MINOR_CATEGORY_ORDER[b[0]!.category]
      || Math.min(...a.map((i) => SEVERITY_RANK[i.severity])) - Math.min(...b.map((i) => SEVERITY_RANK[i.severity])))
    .slice(0, MAX_MINOR_FIXES)
    .map(([code, items]) => {
      const entryIds = [...new Set(items.flatMap((item) => item.entryIds))]
      const labels = entryIds.map((id) => entryById.get(id)).filter((entry): entry is V52EntryAssessment => Boolean(entry)).map(entryDisplayLabel)
      return { code, text: minorFixText(code, items, labels), entryIds }
    })
}

/**
 * Entry yang diberi draf: maksimal 4. Prioritas: entry utama yang perlu dirapikan atau belum
 * `clear` (sesuai urutan di CV), lalu entry lain yang disebut tindakan utama.
 */
export function selectDraftEntryIds(actions: readonly V52UserAction[], entries: readonly V52EntryAssessment[], max = 4): string[] {
  const picked: string[] = []
  const push = (id: string) => { if (!picked.includes(id) && picked.length < max) picked.push(id) }
  const drafted = new Set(actions
    .filter((action) => action.type !== 'complete' && action.type !== 'align')
    .flatMap((action) => action.entryIds))
  for (const entry of entries) {
    if (entry.isPrimary && (drafted.has(entry.entryId) || entry.evidenceClarity !== 'clear' || entry.writingReadiness === 'needs_editing')) {
      push(entry.entryId)
    }
  }
  for (const action of actions) {
    if (action.type === 'complete' || action.type === 'align') continue
    action.entryIds.forEach(push)
  }
  return picked
}