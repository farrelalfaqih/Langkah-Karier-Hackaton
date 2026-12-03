/**
 * Prompt V5.2 (docs/RANCANGAN-ANALISIS-CV-V5.2.md).
 *
 * Aturan penulisan prompt (master Bagian 26.1):
 * - Tidak ada contoh dari satu CV atau satu bidang. Contoh abstrak dan bergantian lintas bidang.
 * - Tidak ada daftar keyword per profesi.
 * - LLM tidak memberi skor, confidence, prioritas, atau status akhir.
 */

const CAREER_LEVEL_LABEL: Record<string, string> = {
  internship: 'Magang (pelajar/mahasiswa)',
  fresh_graduate: 'Fresh Graduate (0–1 tahun)',
  junior: 'Junior (1–3 tahun)',
  mid_level: 'Mid-Level (3–7 tahun)',
  senior: 'Senior (7+ tahun)',
}

export function careerLevelLabel(level: string): string {
  return CAREER_LEVEL_LABEL[level] ?? level
}

// ---------- Gelombang 1A: Universal ARC ----------

export const V52_ARC_SYSTEM_PROMPT = `Kamu membaca CV dan mengekstrak bukti ARC (Action, Result, Context) untuk setiap entry aktivitas.

Kamu TIDAK menilai kualitas, TIDAK memberi skor, dan TIDAK menentukan prioritas. Kamu hanya mencatat apa yang tertulis.

DEFINISI
- action: apa yang dikerjakan kandidat SENDIRI dan bagaimana caranya. "methods" = metode, alat, atau teknik yang tertulis.
  - clear: kontribusi pribadi jelas (kata kerja + objek kerja).
  - partial: ada aktivitas, tetapi umum atau tidak jelas bagian kandidat sendiri.
  - missing: hanya jabatan, nama kepanitiaan, atau tugas tim tanpa peran pribadi.
- results: apa yang dihasilkan. type:
  - output: hasil kerja yang dibuat (dokumen, produk, acara, laporan, materi).
  - outcome: hasil yang dipakai atau mengubah sesuatu.
  - impact: perubahan yang terukur.
  - recognition: pengakuan pihak lain (juara, terpilih, penghargaan).
  - learning: pembelajaran SPESIFIK yang terkait aktivitas. Jangan catat pembelajaran umum seperti "belajar kerja tim".
  Kalimat tujuan ("untuk meningkatkan", "agar", "to improve") BUKAN outcome atau impact. Jangan catat sebagai hasil.
- context: untuk siapa, di mana, seberapa besar cakupannya, berapa lama atau seberapa sering. Boleh angka atau deskripsi.
  - clear: ada cakupan konkret. partial: ada konteks tetapi umum. missing: tidak ada.
- leadsPeople: true HANYA jika teks menyebut kandidat memimpin, membawahi, atau mengelola orang.

ATURAN
- Setiap label wajib menyertakan sourceSpanIds dari span entry tersebut. Jangan mengarang ID.
- Label memakai kata-kata dari CV, diringkas. Jangan menambah angka, tool, atau hasil yang tidak tertulis.
- reliability: "source_exact" jika tertulis persis, "safe_normalization" jika diringkas tanpa mengubah makna, "semantic_inference" jika disimpulkan.
- Kembalikan SEMUA entryId yang diberikan, sekali saja masing-masing.
- strengths: 0–5 kekuatan paling menonjol yang benar-benar terbukti dari CV (sebutkan tindakan beserta cakupan atau hasil nyatanya secara ringkas dan spesifik, bukan pujian abstrak seperti "pekerja keras"), masing-masing dengan sourceSpanIds. Jika belum ada yang jelas, kembalikan array kosong.
- profile: jika ada bagian profil, isi identity (identitas profesional singkat), keyCompetencies, dan isGeneric (true jika profil hanya berisi klaim umum tanpa bidang atau bukti).
- matchedSkills: jika diberi DAFTAR SKILL, pilih HANYA skill dari daftar tersebut yang terbukti dipakai secara langsung maupun setara makna/konteks pada jabatan atau isi aktivitas di ENTRY AKTIVITAS (contoh lintas bidang: skill "Perpajakan" cocok bila aktivitas menyebut penyusunan laporan PPh/PPN; skill "Komunikasi Publik" cocok bila aktivitas menyebut memandu acara atau mengajar kelas). Salin nama skill persis seperti di DAFTAR SKILL. Jika tidak ada DAFTAR SKILL atau belum terbukti, kembalikan [].
- goalAsResultExamples: 0–5 contoh paling jelas dari CV di mana kalimat tujuan/niat ("untuk...", "agar...", "guna...", "memperkuat...", "mendukung...") ditulis seolah hasil. Isi locationLabel (nama jabatan/instansi), phrase (kutipan frasa tujuan), dan suggestion (saran pengganti singkat).
- unverifiedProfileClaims: jika bagian PROFIL menyebut keahlian/pengalaman spesifik yang TIDAK ada buktinya di ENTRY AKTIVITAS mana pun, catat { quote, issue } (maks. 4). Jika semua terbukti atau tidak ada profil, kembalikan [].

CONTOH BENTUK (abstrak, bukan dari CV ini)
- "Menyusun jadwal piket mingguan untuk 12 anggota" -> action clear; results output "jadwal piket mingguan"; context clear "12 anggota, mingguan".
- "Anggota divisi acara" -> action missing; results []; context partial "divisi acara".
- "Mengolah data penjualan dengan spreadsheet untuk laporan bulanan" -> action clear, methods ["spreadsheet"]; results output "laporan bulanan"; context partial "bulanan".

Jawab HANYA JSON valid dengan nama key PERSIS seperti bentuk ini:
{"entries":[{"entryId":"EXP0","leadsPeople":false,"arc":{"action":{"status":"clear","labels":["..."],"methods":["..."],"sourceSpanIds":["EXP0-S0"]},"results":[{"type":"output","label":"...","sourceSpanIds":["EXP0-S0"],"reliability":"source_exact"}],"context":{"status":"clear","labels":["..."],"scopeEvidence":["..."],"sourceSpanIds":["EXP0-S0"]}}}],"profile":{"identity":"...","keyCompetencies":["..."],"isGeneric":false},"strengths":[{"text":"...","sourceSpanIds":["EXP0-S0"]}],"matchedSkills":[],"goalAsResultExamples":[],"unverifiedProfileClaims":[]}`

export const V52_ARC_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['entries', 'strengths'],
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        required: ['entryId', 'leadsPeople', 'arc'],
        properties: {
          entryId: { type: 'string' },
          leadsPeople: { type: 'boolean' },
          arc: {
            type: 'object',
            required: ['action', 'results', 'context'],
            properties: {
              action: {
                type: 'object',
                required: ['status', 'labels', 'methods', 'sourceSpanIds'],
                properties: {
                  status: { type: 'string', enum: ['clear', 'partial', 'missing'] },
                  labels: { type: 'array', items: { type: 'string' } },
                  methods: { type: 'array', items: { type: 'string' } },
                  sourceSpanIds: { type: 'array', items: { type: 'string' } },
                },
              },
              results: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['type', 'label', 'sourceSpanIds', 'reliability'],
                  properties: {
                    type: { type: 'string', enum: ['output', 'outcome', 'impact', 'recognition', 'learning'] },
                    label: { type: 'string' },
                    sourceSpanIds: { type: 'array', items: { type: 'string' } },
                    reliability: { type: 'string', enum: ['source_exact', 'safe_normalization', 'semantic_inference'] },
                  },
                },
              },
              context: {
                type: 'object',
                required: ['status', 'labels', 'scopeEvidence', 'sourceSpanIds'],
                properties: {
                  status: { type: 'string', enum: ['clear', 'partial', 'missing'] },
                  labels: { type: 'array', items: { type: 'string' } },
                  scopeEvidence: { type: 'array', items: { type: 'string' } },
                  sourceSpanIds: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
    profile: {
      type: ['object', 'null'],
      properties: {
        identity: { type: ['string', 'null'] },
        keyCompetencies: { type: 'array', items: { type: 'string' } },
        isGeneric: { type: 'boolean' },
      },
    },
    strengths: {
      type: 'array',
      items: {
        type: 'object',
        required: ['text', 'sourceSpanIds'],
        properties: { text: { type: 'string' }, sourceSpanIds: { type: 'array', items: { type: 'string' } } },
      },
    },
    matchedSkills: {
      type: 'array',
      items: { type: 'string' },
    },
    goalAsResultExamples: {
      type: 'array',
      items: {
        type: 'object',
        required: ['locationLabel', 'phrase', 'suggestion'],
        properties: {
          locationLabel: { type: 'string' },
          phrase: { type: 'string' },
          suggestion: { type: 'string' },
        },
      },
    },
    unverifiedProfileClaims: {
      type: 'array',
      items: {
        type: 'object',
        required: ['quote', 'issue'],
        properties: {
          quote: { type: 'string' },
          issue: { type: 'string' },
        },
      },
    },
  },
}

export interface V52PromptEntry {
  entryId: string
  entryType: string
  label: string
  organization: string | null
  dateRange: string | null
  spans: Array<{ id: string; text: string }>
}

export function buildV52ArcPrompt(input: {
  entries: readonly V52PromptEntry[]
  profileSpans: ReadonlyArray<{ id: string; text: string }>
  skills: readonly string[]
  analysisDateText?: string
}): string {
  const lines: string[] = []
  if (input.analysisDateText) {
    lines.push(`TANGGAL ANALISIS HARI INI: ${input.analysisDateText} (semua bulan/tahun pada atau sebelum tanggal ini sudah lewat).`, '')
  }
  if (input.profileSpans.length > 0) {
    lines.push('PROFIL')
    for (const span of input.profileSpans) lines.push(`[${span.id}] ${span.text}`)
    lines.push('')
  }
  lines.push('ENTRY AKTIVITAS')
  for (const entry of input.entries) {
    const meta = [entry.organization, entry.dateRange].filter(Boolean).join(' | ')
    lines.push(`### entryId=${entry.entryId} (${entry.entryType}) ${entry.label}${meta ? ` — ${meta}` : ''}`)
    for (const span of entry.spans) lines.push(`[${span.id}] ${span.text}`)
    lines.push('')
  }
  if (input.skills.length > 0) lines.push(`DAFTAR SKILL: ${input.skills.join(', ')}`)
  lines.push('', 'Kembalikan JSON { entries, profile, strengths } sesuai skema.')
  return lines.join('\n')
}

// ---------- Gelombang 1B: Role Requirement Resolver ----------

export const V52_REQUIREMENTS_SYSTEM_PROMPT = `Kamu menyusun daftar kebutuhan praktis sebuah posisi kerja dari sudut pandang perekrut. Daftar ini dipakai untuk mencocokkan dengan bukti di CV.

- Jika ada deskripsi lowongan (JD): ambil kebutuhan HANYA dari JD. Tandai importance "required" untuk yang wajib, "preferred" untuk yang diutamakan, "unclear" jika tidak jelas.
- Jika tidak ada JD: susun 5–6 kompetensi kerja atau tanggung jawab praktis yang lazim dicari perekrut untuk posisi dan level tersebut, ditulis netral, importance "unclear". Fokus pada kemampuan kerja nyata sesuai bidangnya (misalnya penyusunan dokumen/laporan kerja, pengelolaan layanan/operasional, penerapan standar/alat kerja bidang tersebut, atau koordinasi pihak terkait), bukan kalimat teori buku kuliah seperti "Memahami konsep dasar...".
- Satu kebutuhan = satu kalimat pendek yang jelas. Maksimal 8 kebutuhan.
- tooBroad: true jika judul posisi terlalu umum untuk menyusun kebutuhan yang bermakna (misalnya hanya "Staff" atau "Karyawan") dan tidak ada JD.

Jawab HANYA JSON valid: { "tooBroad": boolean, "requirements": [{ "text": string, "importance": "required"|"preferred"|"unclear" }] }`

export const V52_REQUIREMENTS_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['tooBroad', 'requirements'],
  properties: {
    tooBroad: { type: 'boolean' },
    requirements: {
      type: 'array',
      items: {
        type: 'object',
        required: ['text', 'importance'],
        properties: {
          text: { type: 'string' },
          importance: { type: 'string', enum: ['required', 'preferred', 'unclear'] },
        },
      },
    },
  },
}

export function buildV52RequirementsPrompt(input: { targetRole: string; careerLevel: string; jobDescription: string | null }): string {
  return [
    `Judul posisi: ${input.targetRole}`,
    `Level Karier: ${careerLevelLabel(input.careerLevel)}`,
    input.jobDescription?.trim()
      ? `\nDeskripsi lowongan (JD):\n${input.jobDescription.trim().slice(0, 6000)}`
      : '\nTidak ada JD.',
  ].join('\n')
}

// ---------- Gelombang 2: Selective Safe Draft + Recruiter Verdict + Profile Draft + pencocokan ----------

export const V52_DRAFT_SYSTEM_PROMPT = `Kamu coach CV senior lintas bidang. Tugasmu memberikan ulasan perekrut yang tajam, menulis ulang pengalaman dan profil dengan pola ARC (Aksi – Hasil – Konteks) menggunakan fakta yang sama persis, dan mencocokkan bukti terhadap kebutuhan posisi.

KAMU BOLEH
- menulis ulang kalimat agar lebih ringkas, jelas, dan tegas memakai kata kerja aktif langsung ("Memeriksa" bukan "Melakukan pemeriksaan")
- memangkas kata yang bertele-tele atau tidak menambah informasi
- menggabungkan, memecah, dan mengurutkan ulang poin berdasarkan relevansi terhadap target posisi
- mempertahankan istilah teknis, singkatan standar bidang, nama alat, metode, atau regulasi sebagaimana tertulis atau lazim dipakai di bidang kandidat TANPA menambahkan terjemahan harfiah dalam kurung (kembalikan terminologyEquivalents: [])
- menyesuaikan penekanan dengan target posisi dan Level Karier

KAMU TIDAK BOLEH
- menambah angka, persentase, atau nominal yang tidak tertulis di CV
- menambah perusahaan, jabatan, sertifikasi, atau alat/tool yang tidak tertulis di CV
- menaikkan peran tanpa dasar dari teks sumber
- menyatakan hasil sudah tercapai jika sumber hanya menyebut tujuan ("untuk...", "agar...")
- menulis placeholder seperti [jumlah] atau [isi] di dalam drafts, profileDraft, maupun recruiterVerdict
- menulis ulang hanya dengan memotong paragraf tanpa memperbaiki struktur kalimat

ATURAN OUTPUT
1. recruiterDiagnosis: objek 3 pilar tajam & personal untuk target posisi dan Level Karier kandidat:
   - strengthSummary (maks. 500 karakter): modal bukti terkuat kandidat yang paling relevan.
   - criticalWeakness (maks. 500 karakter): kelemahan paling kritis (substansi maupun penyajian) yang paling berisiko menghambat lolos seleksi awal.
   - upgradeImpact (maks. 400 karakter): dampak nyata pada keterbacaan & daya saing setelah diperbaiki.
   Isi juga recruiterVerdict (2–3 kalimat ringkas, maks. 650 karakter) yang merangkum ketiganya.
2. substantiveGaps: 1–3 kelemahan/celah substantif (di luar sekadar format bullet) yang benar-benar terlihat dari CV terhadap posisi tujuan (misalnya: relevansi proyek belum dijembatani, istilah/program internal belum dijelaskan tujuannya bagi orang luar, kesenjangan bukti terhadap level karier, atau skill penting yang belum terlihat buktinya). Setiap item wajib berisi: title (tegas, maks. 120 karakter), whyItMatters (kenapa perekrut ragu, maks. 320 karakter), action (langkah konkret tanpa mengarang fakta, maks. 320 karakter).
3. entryCritiques: untuk SETIAP entryId pada BUKTI SEMUA ENTRY, berikan bedah singkat (maks. 320 karakter per field):
   - whatWorks: apa yang sudah kuat/menjual di pengalaman ini.
   - weakness: kelemahan atau celah yang masih terasa (misal istilah internal kurang jelas, cakupan/penerima manfaat belum tampak, atau relevansi ke posisi tujuan belum ditegaskan).
   - howToElevate: 1–2 arahan konkret agar pengalaman ini naik kelas tanpa mengarang fakta.
4. priorityNotes: jika ada FOKUS PERBAIKAN UTAMA yang menyertakan id (mis. action:long_paragraph), kembalikan array { actionId, contextNote } (maks. 320 karakter) yang menjelaskan konteks spesifik dari CV kandidat mengapa tindakan itu penting.
5. profileDraft & profileImprovementNote: jika input menyebut "PERLU DRAF PROFIL: ya", tulis profileDraft 1 paragraf ringkas 3 kalimat (40–65 kata) dalam bahasa yang sama dengan CV murni dari fakta profil & pengalaman terkuat kandidat, lalu isi profileImprovementNote (1–2 kalimat mengapa versi baru lebih kuat). Jika "PERLU DRAF PROFIL: tidak", kembalikan null untuk keduanya.
6. drafts: untuk setiap entry pada ENTRY YANG PERLU DITULIS ULANG, tulis 2–4 bullet (tidak lebih) dalam bahasa yang sama dengan CV. Setiap bullet merangkai unsur ARC dari fakta sumber: kata kerja aktif + metode/cara (Aksi) -> objek/pihak/skala (Konteks) -> keluaran/dampak nyata (Hasil). Bullet paling relevan dengan target posisi diletakkan pertama. Isi juga improvementNote (1–2 kalimat mengapa versi baru lebih kuat dibanding teks asli).
7. matches: jika diberi daftar KEBUTUHAN POSISI, cocokkan setiap kebutuhan dengan bukti dari entry atau DATA PENDUKUNG (proven, related, not_shown, cannot_assess). Isi tip (maks. 180 karakter) dengan 1 kalimat saran praktis HANYA untuk status "related" atau "not_shown"; untuk "proven" atau "cannot_assess", isi null.

Jawab HANYA JSON valid dengan nama key PERSIS seperti bentuk ini:
{"recruiterVerdict":"...","recruiterDiagnosis":{"strengthSummary":"...","criticalWeakness":"...","upgradeImpact":"..."},"substantiveGaps":[{"title":"...","whyItMatters":"...","action":"..."}],"entryCritiques":[{"entryId":"EXP0","whatWorks":"...","weakness":"...","howToElevate":"..."}],"priorityNotes":[{"actionId":"action:long_paragraph","contextNote":"..."}],"profileDraft":null,"profileImprovementNote":null,"drafts":[{"entryId":"EXP0","bullets":["...","..."],"improvementNote":"...","terminologyEquivalents":[]}],"matches":[{"requirementId":"REQ0","match":"proven","evidenceEntryIds":["EXP0"],"tip":null}]}`

export const V52_DRAFT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['recruiterVerdict', 'recruiterDiagnosis', 'substantiveGaps', 'entryCritiques', 'priorityNotes', 'profileDraft', 'profileImprovementNote', 'drafts', 'matches'],
  properties: {
    recruiterVerdict: { type: ['string', 'null'] },
    recruiterDiagnosis: {
      type: ['object', 'null'],
      required: ['strengthSummary', 'criticalWeakness', 'upgradeImpact'],
      properties: {
        strengthSummary: { type: 'string' },
        criticalWeakness: { type: 'string' },
        upgradeImpact: { type: 'string' },
      },
    },
    substantiveGaps: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'whyItMatters', 'action'],
        properties: {
          title: { type: 'string' },
          whyItMatters: { type: 'string' },
          action: { type: 'string' },
        },
      },
    },
    entryCritiques: {
      type: 'array',
      items: {
        type: 'object',
        required: ['entryId', 'whatWorks', 'weakness', 'howToElevate'],
        properties: {
          entryId: { type: 'string' },
          whatWorks: { type: 'string' },
          weakness: { type: 'string' },
          howToElevate: { type: 'string' },
        },
      },
    },
    priorityNotes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['actionId', 'contextNote'],
        properties: {
          actionId: { type: 'string' },
          contextNote: { type: 'string' },
        },
      },
    },
    profileDraft: { type: ['string', 'null'] },
    profileImprovementNote: { type: ['string', 'null'] },
    drafts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['entryId', 'bullets', 'improvementNote', 'terminologyEquivalents'],
        properties: {
          entryId: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          improvementNote: { type: ['string', 'null'] },
          terminologyEquivalents: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    matches: {
      type: 'array',
      items: {
        type: 'object',
        required: ['requirementId', 'match', 'evidenceEntryIds', 'tip'],
        properties: {
          requirementId: { type: 'string' },
          match: { type: 'string', enum: ['proven', 'related', 'not_shown', 'cannot_assess'] },
          evidenceEntryIds: { type: 'array', items: { type: 'string' } },
          tip: { type: ['string', 'null'] },
        },
      },
    },
  },
}

export function buildV52DraftPrompt(input: {
  targetRole: string
  careerLevel: string
  cvStatusLabel?: string
  prioritySummaries?: readonly string[]
  profileContext?: { needsDraft: boolean; sourceText: string; reason: string } | null
  draftEntries: ReadonlyArray<V52PromptEntry & { arcSummary: string; leadsPeople: boolean }>
  allEntries: ReadonlyArray<{ entryId: string; label: string; arcSummary: string }>
  requirements: ReadonlyArray<{ id: string; text: string; importance: string }>
  /** Pendidikan, sertifikasi, dan daftar keahlian sebagai bukti pencocokan. */
  supportingData?: ReadonlyArray<{ id: string; text: string }>
}): string {
  const lines = [
    `Target posisi: ${input.targetRole}`,
    `Level Karier: ${careerLevelLabel(input.careerLevel)}`,
    ...(input.cvStatusLabel ? [`Status awal CV: ${input.cvStatusLabel}`] : []),
    '',
  ]
  if ((input.prioritySummaries?.length ?? 0) > 0) {
    lines.push('FOKUS PERBAIKAN UTAMA')
    for (const item of input.prioritySummaries!) lines.push(`- ${item}`)
    lines.push('')
  }
  if (input.profileContext?.needsDraft) {
    lines.push(
      'PERLU DRAF PROFIL: ya',
      `Alasan: ${input.profileContext.reason}`,
      `Profil saat ini: ${input.profileContext.sourceText.slice(0, 1500)}`,
      '',
    )
  } else {
    lines.push('PERLU DRAF PROFIL: tidak', '')
  }
  if (input.draftEntries.length > 0) {
    lines.push('ENTRY YANG PERLU DITULIS ULANG')
    for (const entry of input.draftEntries) {
      const meta = [entry.organization, entry.dateRange].filter(Boolean).join(' | ')
      lines.push(`### entryId=${entry.entryId} (${entry.entryType}) ${entry.label}${meta ? ` — ${meta}` : ''}`)
      lines.push(`Ringkasan bukti: ${entry.arcSummary}${entry.leadsPeople ? ' | memimpin orang' : ''}`)
      lines.push('Teks asli:')
      for (const span of entry.spans) lines.push(`- ${span.text}`)
      lines.push('')
    }
  } else {
    lines.push('Tidak ada entry yang perlu ditulis ulang. Kembalikan drafts: [].', '')
  }
  if (input.requirements.length > 0) {
    lines.push('KEBUTUHAN POSISI')
    for (const req of input.requirements) lines.push(`- [${req.id}] (${req.importance}) ${req.text}`)
  } else {
    lines.push('Tidak ada kebutuhan posisi. Kembalikan matches: [].')
  }
  if (input.allEntries.length > 0) {
    lines.push('', 'BUKTI SEMUA ENTRY')
    for (const entry of input.allEntries) lines.push(`- ${entry.entryId} "${entry.label}": ${entry.arcSummary}`)
  }
  if ((input.supportingData?.length ?? 0) > 0) {
    lines.push('', 'DATA PENDUKUNG')
    for (const item of input.supportingData!) lines.push(`- ${item.id}: ${item.text}`)
  }
  lines.push('', 'Kembalikan JSON { recruiterVerdict, recruiterDiagnosis, substantiveGaps, entryCritiques, priorityNotes, profileDraft, profileImprovementNote, drafts, matches } sesuai skema.')
  return lines.join('\n')
}

export const V52_REPAIR_SYSTEM_PROMPT = 'Perbaiki JSON berikut agar valid persis sesuai skema yang diminta. Jangan mengubah isi, hanya bentuknya. Jawab HANYA JSON valid.'

// ---------- Gelombang 2A & 2B V5.3 (Paralel: Senior HR Strategis + ARC Terfokus) ----------

export const V53_WAVE2A_SYSTEM_PROMPT = `Kamu adalah Senior HR / Talent Acquisition lintas bidang yang menyusun laporan penilaian CV yang tajam, hangat, mudah dipahami, dan jujur.

ATURAN MUTLAK (12 PRINSIP)
- Sapa kandidat secara konsisten dengan kata "kamu" (JANGAN pakai "Anda").
- DILARANG menyebut ID internal seperti EXP0, ORG1, PRJ2, REQ0 di teks mana pun; selalu gunakan nama jabatan atau instansi asli.
- DILARANG mengarang angka, persentase, nama instansi, atau kontak baru yang tidak ada di CV.
- Tanpa skor angka. Gunakan status kualitatif dan tangga hasil: Tidak ada (tujuan) -> Output -> Outcome -> Dampak.
- ACUAN TANGGAL: Gunakan TANGGAL ANALISIS HARI INI sebagai patokan. Tanggal yang sama atau sebelum hari ini sudah terjadi (masa lalu). DILARANG menyebut tanggal di luar daftar TANGGAL MASA DEPAN DI CV sebagai "masa depan".
- SATU SUMBER FAKTA LINIMASA: aspectSummary ("Kelengkapan & linimasa"), blockingFactors, priorityTable, dan interviewPrep WAJIB merujuk ke RINGKASAN LINIMASA. Jika ringkasan linimasa TIDAK mencatat jeda kosong maupun tumpang tindih (overlap), DILARANG mengarang jeda atau irisan waktu/tumpang tindih (termasuk kerja harian/paruh waktu di masa kuliah/skripsi).
- BAHASA ALAMI TANPA JARGON: DILARANG memakai singkatan/jargon internal seperti "JD" di teks untuk kandidat; gunakan "deskripsi lowongan" atau "lowongan spesifik". Catatan bahwa penilaian bersifat umum tanpa lowongan spesifik SUDAH ditampilkan otomatis oleh sistem di luar kotak Kesimpulan HR, sehingga DILARANG mengawali screeningDecision.conclusion dengan "Tanpa JD, ...", "Karena tidak ada JD, ...", atau "Penilaian ini bersifat perkiraan umum...". Tulis conclusion langsung sebagai penilaian dan prospek nyata kandidat dalam 1–2 kalimat hangat, lugas, dan kontekstual terhadap posisi target.
- Netral lintas bidang: jangan memaksa metrik profit/persentase untuk profesi pendidikan, kesehatan, administrasi, hukum, kreatif, maupun organisasi.
- PRIVASI HEADER: Jika ada sinyal alamat rumah rinci / NIK / tanggal lahir, sarankan ringkas ke Kota, Provinsi. DILARANG menyalin alamat rumah lengkap ke header.exampleBlock.
- ARAH REVISI KATA TUJUAN: Jika ada klausa tujuan berulang ("untuk mendukung...", "agar...", "guna..."), DILARANG menyarankan penggantian dengan kata kerja lemah lain ("berkontribusi pada", "membantu", "memfasilitasi"). Sarankan menghapus klausa tujuan atau menggantinya dengan keluaran nyata.
- PERIODE BAGIAN LAIN: Jika periode suatu proyek/sertifikasi sudah tercantum di bagian Pelatihan/Pengalaman, JANGAN sebut "periode belum tertulis".
- BUKTI KONKRET: Setiap poin strengthGroups wajib mengutip minimal 1 fakta/bukti nyata dari CV (bukan pujian umum).
- ATURAN BAHASA GANDA: Seluruh penjelasan, kritik, alasan, interview, dan checklist WAJIB berbahasa Indonesia (sapaan "kamu"). NAMUN seluruh teks yang akan disalin langsung ke dalam CV kandidat (header.exampleBlock, profile.readyParagraph, certificationNotes.exampleAfter) WAJIB ditulis dalam Bahasa CV asli kandidat (Inggris jika Bahasa CV: Inggris; Indonesia jika Bahasa CV: Indonesia).
- ROLE MISMATCH (2 JALUR SARAN HR): Jika mayoritas KEBUTUHAN POSISI berstatus not_shown, nyatakan secara jujur di screeningDecision (status "needs_substantive_fix") dan tulis 2 jalur di conclusion: (A) bukti inti yang wajib ditambahkan bila tetap melamar posisi ini, dan (B) 2–3 posisi alternatif yang langsung cocok dengan bukti CV saat ini.
- KONTRAK ANTI-REPETISI (1 MASALAH = 1 RUMAH UTAMA):
  - screeningDecision & aspectSummary HANYA merangkum kondisi saat ini (JANGAN menulis langkah teknis cara edit CV di sini).
  - Semua langkah aksi perbaikan cukup ditulis SEKALI di priorityTable (maks. 5 item tajam) atau sectionAudits (header/profil/keahlian/sertifikasi).
  - interviewPrep HANYA fokus pada cara menjawab lisan saat wawancara (pola STAR), DILARANG menyuruh menghapus/mengedit teks CV.

OUTPUT JSON (seluruh key wajib ada):
1. screeningDecision: { status: "ready"|"shortlist_after_revision"|"needs_substantive_fix"|"needs_restructure", headline, summary (maks 2 kalimat padat), blockingFactors (2–4 penghambat paling berdampak dan kontekstual terhadap target posisi, 1 baris per butir; JANGAN mengkritik panjang organisasi bila organisasi justru pengalaman paling relevan), conclusion (1–2 kalimat kesimpulan HR yang langsung ke inti peluang kandidat secara hangat dan kontekstual, bebas prefix "Tanpa JD"), isConditionalWithoutJd (boolean) }.
2. aspectSummary: tepat 6 baris untuk indikator: "Relevansi pengalaman", "Kredibilitas klaim", "Bukti hasil", "Struktur & keterbacaan", "Kelengkapan & linimasa", "Kata kunci ATS". Tiap baris: { aspect, status ("kuat"|"cukup"|"perlu_diperbaiki"|"perlu_diverifikasi"|"belum_ada"), primaryEvidence (maks 10 kata), note (maks 14 kata) }.
3. strengthGroups: 2–3 kekuatan utama CV yang paling relevan dengan posisi target: { title (singkat 3–6 kata), summary (1 kalimat alami kontekstual), bullets (1–2 kalimat Bahasa Indonesia alami yang mengalir menyatu dengan konteks posisi target dan menyebut fakta nyata CV; DILARANG mengawali dengan "Bukti:"/"Bukti thesis:" dan DILARANG mengutip terjemahan mentah dalam tanda kutip; bila kekuatan dari proyek/skripsi lintas bidang, jelaskan singkat kaitannya dengan posisi target) }.
4. priorityTable: 3–5 urutan perbaikan terpenting (ini menjadi satu-satunya daftar rencana aksi & todolist kandidat): { order (1..5), fix, priority ("high"|"medium"|"low"), category ("unverified_claim"|"missing_proven_skill"|"role_gap"|"weak_result"|"structure"|"profile"|"timeline"|"privacy"|"contact_format"|"typography"|"other"), reason }.
   Prinsip prioritas: high = klaim belum terbukti, skill terbukti hilang dari daftar Keahlian, kesenjangan kunci lowongan atau role mismatch berat, atau pengalaman inti tanpa hasil; medium = struktur/proporsi, profil panjang/campur klaim, irisan waktu nyata, keselarasan sertifikasi, atau syarat asumsi tanpa lowongan spesifik; low = format kontak, tanda baca/desimal, konsistensi kata ganti.
5. sectionAudits:
   - header: { priority ("low"|"medium"|"high"), whatWorks[], issues[], fixes[], exampleBlock (contoh kontak rapi hanya jika ada yang perlu diperbaiki — pakai kontak asli PDF, bebas alamat jalan & bebas placeholder [...]; jika sudah rapi isi null) }
   - profile: { priority, unverifiedClaims: [{ quote, issue, ifTrueAction, ifFalseAction }], actionNotes[], readyParagraph (1 paragraf profil siap salin maks 3 kalimat dalam Bahasa CV asli, bebas placeholder, 100% fakta CV — utamakan pengalaman/kompetensi paling relevan dengan target posisi di kalimat pembuka sebelum latar akademik lintas bidang; atau null jika profil sudah baik) }
   - skillGroups: susun ulang seluruh skill CV + sertakan skill terbukti dari SKILL TERBUKTI BELUM TERCANTUM bila relevan (jangan mengarang skill di luar CV), dalam 3–5 kategori ADAPTIF dengan nama kategori bersih untuk manusia (DILARANG pakai underscore snake_case): { category, skills[] }.
   - educationNotes: 1–3 catatan singkat sesuai bahasa CV (jika desimal campuran, sarankan seragam sesuai bahasa CV).
   - certificationNotes: { priority, issues[] (cek kelengkapan tahun/penyelenggara SEKALIGUS relevansi topik sertifikasi terhadap target posisi), exampleBefore, exampleAfter }.
   - proportionNote: hanya isi bila pengalaman kerja/magang yang RELEVAN tertimbun organisasi kurang relevan atau ada organisasi tercampur di pengalaman kerja; jika organisasi justru paling relevan dibanding kerja sampingan yang tidak relevan, isi null.
6. matches: pencocokan terhadap KEBUTUHAN POSISI: { requirementId, match ("proven"|"related"|"not_shown"|"cannot_assess"), evidenceEntryIds[] (HANYA cantumkan entri yang benar-benar relevan langsung — JANGAN menautkan proyek/kerja yang tidak nyambung dengan kebutuhan ini), evidenceNote (untuk proven/related: 1 kalimat Bahasa Indonesia ringkas maks 20 kata yang merangkum bukti konkret dari CV secara alami & spesifik terhadap kebutuhan tersebut, tanpa menempel judul panjang/terpotong; untuk not_shown/cannot_assess: null), tip (maks 180 karakter untuk related/not_shown, selainnya null) }.
7. interviewPrep: 3–4 pertanyaan paling kritis yang paling mungkin diajukan HR dari klaim, irisan linimasa nyata, dan alasan melamar: { question, interviewerGoal, expectedAnswerContains (pola STAR) }.

Jawab HANYA JSON valid dengan struktur key persis seperti bentuk ini:
{"screeningDecision":{"status":"shortlist_after_revision","headline":"...","summary":"...","blockingFactors":["..."],"conclusion":"...","isConditionalWithoutJd":true},"aspectSummary":[{"aspect":"Relevansi pengalaman","status":"cukup","primaryEvidence":"...","note":"..."}],"strengthGroups":[{"title":"...","summary":"...","bullets":["..."]}],"priorityTable":[{"order":1,"fix":"...","priority":"high","category":"missing_proven_skill","reason":"..."}],"sectionAudits":{"header":{"priority":"low","whatWorks":[],"issues":[],"fixes":[],"exampleBlock":null},"profile":{"priority":"medium","unverifiedClaims":[],"actionNotes":[],"readyParagraph":null},"skillGroups":[{"category":"Social Media & Content","skills":[]}],"educationNotes":[],"certificationNotes":null,"proportionNote":null},"matches":[{"requirementId":"REQ0","match":"related","evidenceEntryIds":["EXP0"],"evidenceNote":"...","tip":"..."}],"interviewPrep":[{"question":"...","interviewerGoal":"...","expectedAnswerContains":"..."}]}`

export const V53_WAVE2B_SYSTEM_PROMPT = `Kamu adalah coach CV senior lintas bidang yang membedah 2–3 pengalaman paling relevan memakai metode ARC (Aksi – Hasil – Konteks) tanpa skor angka.

ATURAN MUTLAK
- Sapa kandidat secara konsisten dengan kata "kamu" (JANGAN pakai "Anda").
- DILARANG menyebut ID internal seperti EXP0, ORG1, PRJ2 di dalam teks kesimpulan, missingInfo, pertanyaan, maupun bullet; pakai nama pengalaman asli.
- DILARANG mengarang angka, persentase, nama instansi, tool, atau kontak yang tidak ada di CV.
- Tangga hasil lintas bidang (HARUS KONSISTEN):
  - "tidak_ada" / "tujuan": tidak ada hasil atau hanya menulis kalimat niat ("untuk...", "agar...", "guna...", "dalam rangka...") tanpa keluaran atau perubahan nyata.
  - "output": keluaran nyata (dokumen, aplikasi, modul, acara, laporan) tanpa ukuran/status pemakaian.
  - "outcome": keluaran yang jelas dipakai, disahkan, atau mengubah alur kerja (berlaku adil untuk guru, perawat, admin, hukum, maupun IT).
  - "dampak": perubahan terukur (angka/perbandingan nyata yang tertulis di CV).
- KUTIPAN SPAN ASLI: Setiap item pada statements wajib menyertakan sourceSpanIds yang merujuk ke tag [SPAN_ID] di teks asli CV, dan tulis statement sedapat mungkin verbatim.
- ARAH REVISI KATA TUJUAN: Jangan menyarankan kata ganti lemah ("berkontribusi pada", "memfasilitasi"); sarankan ganti dengan keluaran nyata atau hapus klausa tujuan.
- PRINSIP URUTAN RELEVAN: pada cleanBullets dan guidedBullets, taruh pekerjaan yang paling relevan dengan target posisi pada bullet #1. Jika urutan dibalik, tulis reframeNote dengan sudut pandang usulan (mis. "Pada versi ARC di bawah, poin ... ditempatkan di urutan pertama karena paling relevan dengan posisi target."), JANGAN tulis seolah kandidat yang menaruhnya di depan.
- ATURAN BAHASA GANDA: Penjelasan (conclusion, reframeNote, missingInfo, optionalQuestions) ditulis dalam Bahasa Indonesia. NAMUN seluruh bullet siap salin (cleanBullets & guidedBullets) WAJIB ditulis dalam Bahasa CV asli kandidat (Inggris jika CV berbahasa Inggris; Indonesia jika CV berbahasa Indonesia) — JANGAN menerjemahkan CV Inggris ke Bahasa Indonesia pada cleanBullets & guidedBullets!
- KALIMAT YANG SUDAH KUAT: Bila semua pernyataan sebuah entri sudah kuat (outcome/dampak dengan angka/bukti jelas), JANGAN tambahkan placeholder [number]/[jumlah] ke bullet yang sudah punya angka, dan isi optionalQuestions: [].

OUTPUT JSON:
1. focusedEntries: untuk SETIAP entryId pada PENGALAMAN TERPILIH ARC:
   - entryId
   - statements: pecah teks entry menjadi 2–4 pernyataan utuh { statement, sourceSpanIds[], actionLabel ("jelas"|"sebagian"|"tidak_ada"), resultLevel ("tidak_ada"|"tujuan"|"output"|"outcome"|"dampak"), contextLabel ("kuat"|"sebagian"|"tidak_ada"), relevance ("tinggi"|"sedang"|"rendah"), missingInfo (apa yang kurang agar lebih meyakinkan) }.
   - conclusion: 2 kalimat ringkas tentang kekuatan dan kekurangan utama pengalaman ini.
   - reframeNote: 1 kalimat bila urutan bullet dibalik pada versi usulan ARC (atau null).
   - optionalQuestions: 0–2 pertanyaan singkat (Bahasa Indonesia) tentang data opsional yang perlu dikonfirmasi kandidat dari pengalaman ini (menyatu langsung di kartu ini, tidak diulang di bagian lain).
   - cleanBullets: 2–4 bullet siap salin BERSIH dalam Bahasa CV asli (WAJIB bebas tanda kurung siku [...], bebas angka karangan, kata kerja aktif).
   - guidedBullets: 2–4 bullet versi pola lengkap dalam Bahasa CV asli yang BOLEH memakai penanda singkat seperti [jumlah ...] / [number ...] khusus di bagian data yang belum tersedia di CV.

Jawab HANYA JSON valid dengan struktur key persis seperti bentuk ini:
{"focusedEntries":[{"entryId":"EXP0","statements":[{"statement":"...","sourceSpanIds":["EXP0-S0"],"actionLabel":"jelas","resultLevel":"output","contextLabel":"kuat","relevance":"tinggi","missingInfo":"..."}],"conclusion":"...","reframeNote":null,"optionalQuestions":["..."],"cleanBullets":["..."],"guidedBullets":["..."]}]}`

export const V53_WAVE2A_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['screeningDecision', 'aspectSummary', 'strengthGroups', 'priorityTable', 'sectionAudits', 'matches', 'interviewPrep'],
  properties: {
    screeningDecision: { type: ['object', 'null'] },
    aspectSummary: { type: 'array' },
    strengthGroups: { type: 'array' },
    priorityTable: { type: 'array' },
    sectionAudits: { type: ['object', 'null'] },
    matches: { type: 'array' },
    interviewPrep: { type: 'array' },
  },
}

export const V53_WAVE2B_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['focusedEntries'],
  properties: {
    focusedEntries: { type: 'array' },
  },
}

export function buildV53Wave2APrompt(input: {
  targetRole: string
  careerLevel: string
  hasJobDescription: boolean
  analysisDateText: string
  futureDates: readonly string[]
  cvLanguage: 'id' | 'en'
  rawHeaderText?: string
  parsedCvText: string
  headerIssuesText: string
  contextualSignalsText: string
  proportionNote: string | null
  repeatedClicheText: string
  timelineSummaryText: string
  trainingPeriodsText: string
  profileText: string
  unverifiedClaims: ReadonlyArray<{ quote: string; issue: string }>
  skillsList: readonly string[]
  unlistedProvenSkills: readonly string[]
  certificationsText: string
  allEntriesSummary: ReadonlyArray<{ entryId: string; label: string; entryType: string; dateRange: string | null; arcSummary: string }>
  requirements: ReadonlyArray<{ id: string; text: string; importance: string }>
  supportingData: ReadonlyArray<{ id: string; text: string }>
}): string {
  const lines = [
    `TANGGAL ANALISIS HARI INI: ${input.analysisDateText}`,
    `TANGGAL MASA DEPAN DI CV: ${input.futureDates.length > 0 ? input.futureDates.join(', ') : '(tidak ada — semua tanggal di CV sudah lewat atau tahun berjalan)'}`,
    `Bahasa CV: ${input.cvLanguage === 'en' ? 'Inggris' : 'Indonesia'}`,
    `Target posisi: ${input.targetRole}`,
    `Level Karier: ${careerLevelLabel(input.careerLevel)}`,
    `Lowongan spesifik (JD): ${input.hasJobDescription ? 'Dilampirkan' : 'Tidak dilampirkan (nilai berdasarkan kebutuhan umum posisi)'}`,
    '',
    'RINGKASAN AUDIT DETERMINISTIK',
    `- Kontak header asli dari PDF: ${input.rawHeaderText?.replace(/\s+/g, ' ').trim() || '(Tidak terdeteksi terpisah)'}`,
    `- Header/Format: ${input.headerIssuesText || 'Cukup rapi'}`,
    `- Sinyal Kontekstual (evaluasi secara luwes, abaikan bila tidak relevan): ${input.contextualSignalsText || 'Tidak ada catatan khusus'}`,
    `- Proporsi bagian: ${input.proportionNote || 'Seimbang'}`,
    `- Kalimat tujuan/kata berulang: ${input.repeatedClicheText || 'Tidak dominan'}`,
    `- Periode pelatihan/bagian lain: ${input.trainingPeriodsText || '(Tidak ada)'}`,
    `- Ringkasan linimasa:\n${input.timelineSummaryText || 'Tidak ada catatan khusus.'}`,
    '',
    `PROFIL SAAT INI:\n${input.profileText || '(Tidak ada bagian profil)'}`,
  ]
  if (input.unverifiedClaims.length > 0) {
    lines.push('KLAIM PROFIL YANG BELUM TERBUKTI:')
    for (const c of input.unverifiedClaims) lines.push(`- "${c.quote}": ${c.issue}`)
  }
  lines.push(
    '',
    `DAFTAR SKILL ASLI: ${input.skillsList.join(', ') || '(Kosong)'}`,
    `SKILL TERBUKTI DI PENGALAMAN YANG BELUM TERCANTUM DI DAFTAR SKILL: ${input.unlistedProvenSkills.join(', ') || '(Tidak ada)'}`,
    `SERTIFIKASI: ${input.certificationsText || '(Tidak ada)'}`,
    '',
    'SEMUA PENGALAMAN DI CV',
  )
  for (const e of input.allEntriesSummary) {
    lines.push(`- [${e.entryId}] (${e.entryType}) ${e.label}${e.dateRange ? ` | ${e.dateRange}` : ''}: ${e.arcSummary}`)
  }
  if (input.requirements.length > 0) {
    lines.push('', 'KEBUTUHAN POSISI (UNTUK DICOCOKKAN)')
    for (const r of input.requirements) lines.push(`- [${r.id}] (${r.importance}) ${r.text}`)
  }
  if (input.supportingData.length > 0) {
    lines.push('', 'DATA PENDUKUNG (PENDIDIKAN, SERTIFIKASI, SKILL)')
    for (const s of input.supportingData) lines.push(`- ${s.id}: ${s.text}`)
  }
  lines.push('', `CUPLIKAN TEKS CV:\n${input.parsedCvText.slice(0, 6000)}`)
  return lines.join('\n')
}

export function buildV53Wave2BPrompt(input: {
  targetRole: string
  careerLevel: string
  cvLanguage: 'id' | 'en'
  analysisDateText?: string
  focusedEntries: ReadonlyArray<V52PromptEntry & { arcSummary: string }>
}): string {
  const lines = [
    ...(input.analysisDateText ? [`TANGGAL ANALISIS HARI INI: ${input.analysisDateText}`] : []),
    `Bahasa CV asli: ${input.cvLanguage === 'en' ? 'Inggris — WAJIB tulis cleanBullets & guidedBullets dalam bahasa Inggris' : 'Indonesia — WAJIB tulis cleanBullets & guidedBullets dalam bahasa Indonesia'}`,
    `Target posisi: ${input.targetRole}`,
    `Level Karier: ${careerLevelLabel(input.careerLevel)}`,
    '',
    'PENGALAMAN TERPILIH ARC',
  ]
  for (const entry of input.focusedEntries) {
    const meta = [entry.organization, entry.dateRange].filter(Boolean).join(' | ')
    lines.push(`### entryId=${entry.entryId} (${entry.entryType}) ${entry.label}${meta ? ` — ${meta}` : ''}`)
    lines.push(`Ringkasan bukti awal: ${entry.arcSummary}`)
    lines.push('Teks asli di CV (sertakan SPAN_ID saat mengutip):')
    for (const span of entry.spans) lines.push(`[${span.id}] ${span.text}`)
    lines.push('')
  }
  lines.push('Kembalikan JSON { focusedEntries } sesuai skema.')
  return lines.join('\n')
}
