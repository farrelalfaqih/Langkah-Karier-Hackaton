import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'

import { db, sql } from '../src/db'
import { tryoutExams } from '../src/db/schema/tryouts'
import { users } from '../src/db/schema/auth'
import { createTryoutExam } from '../src/features/tryouts/admin.service'
import type { TryoutExamInput } from '../src/features/tryouts/schema'

type QuestionItem = TryoutExamInput['content'][number]['questions'][number]
type OptionItem = QuestionItem['options'][number]

const SLUG = 'simulasi-skd-cpns-dummy-standar'

async function seed() {
  console.info('[seed-skd-tryout] Memeriksa apakah exam sudah ada...')
  const [existing] = await db
    .select({ id: tryoutExams.id, slug: tryoutExams.slug, title: tryoutExams.title })
    .from(tryoutExams)
    .where(eq(tryoutExams.slug, SLUG))
    .limit(1)

  if (existing) {
    console.info(`[seed-skd-tryout] Exam dengan slug "${SLUG}" sudah ada (ID: ${existing.id}). Melewati seed (idempoten).`)
    return
  }

  // Cari user pertama sebagai authorId jika ada (opsional)
  const [firstUser] = await db
    .select({ id: users.id })
    .from(users)
    .limit(1)

  const authorId = firstUser?.id ?? null

  const scoringConfig = {
    profile: 'skd_cpns' as const,
    pointsPerCorrect: 5,
    thresholds: [
      { topicSlug: 'twk', passingScore: 65 },
      { topicSlug: 'tiu', passingScore: 80 },
      { topicSlug: 'tkp', passingScore: 166 },
    ],
    totalPassingScore: 311,
  }

  const questions: QuestionItem[] = []

  const twkSubtopics = [
    'twk-nasionalisme',
    'twk-integritas',
    'twk-bela-negara',
    'twk-pilar-negara',
    'twk-bahasa-indonesia',
  ]

  const tiuSubtopics = [
    'tiu-verbal-analogi',
    'tiu-verbal-silogisme',
    'tiu-verbal-analitis',
    'tiu-numerik-berhitung',
    'tiu-numerik-deret-angka',
    'tiu-numerik-perbandingan-kuantitatif',
    'tiu-numerik-soal-cerita',
    'tiu-figural-analogi',
    'tiu-figural-ketidaksamaan',
    'tiu-figural-serial',
  ]

  const tkpSubtopics = [
    'tkp-pelayanan-publik',
    'tkp-jejaring-kerja',
    'tkp-sosial-budaya',
    'tkp-tik',
    'tkp-profesionalisme',
    'tkp-anti-radikalisme',
  ]

  // 1. TWK (30 soal single_correct, benar=5, kosong/salah=0)
  for (let i = 1; i <= 30; i++) {
    const qId = randomUUID()
    const options: OptionItem[] = [
      { id: randomUUID(), label: `Pilihan A (Benar) - Kunci jawaban TWK dummy nomor ${i}`, isCorrect: true },
      { id: randomUUID(), label: `Pilihan B (Salah) - Pengecoh TWK nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan C (Salah) - Pengecoh TWK nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan D (Salah) - Pengecoh TWK nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan E (Salah) - Pengecoh TWK nomor ${i}`, isCorrect: false },
    ]
    questions.push({
      id: qId,
      topicSlug: 'twk',
      subtopicSlug: twkSubtopics[(i - 1) % twkSubtopics.length],
      questionType: 'single_correct',
      prompt: `[DUMMY TWK-${i}] Soal latihan Tes Wawasan Kebangsaan dummy nomor ${i} tentang integritas dan pilar negara.`,
      explanation: `Pembahasan soal TWK dummy nomor ${i}: Pilihan A adalah jawaban yang tepat sesuai pedoman kewarganegaraan.`,
      options,
    })
  }

  // 2. TIU (35 soal single_correct, benar=5, kosong/salah=0)
  for (let i = 1; i <= 35; i++) {
    const qId = randomUUID()
    const options: OptionItem[] = [
      { id: randomUUID(), label: `Pilihan A (Benar) - Kunci jawaban TIU dummy nomor ${i}`, isCorrect: true },
      { id: randomUUID(), label: `Pilihan B (Salah) - Pengecoh TIU nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan C (Salah) - Pengecoh TIU nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan D (Salah) - Pengecoh TIU nomor ${i}`, isCorrect: false },
      { id: randomUUID(), label: `Pilihan E (Salah) - Pengecoh TIU nomor ${i}`, isCorrect: false },
    ]
    questions.push({
      id: qId,
      topicSlug: 'tiu',
      subtopicSlug: tiuSubtopics[(i - 1) % tiuSubtopics.length],
      questionType: 'single_correct',
      prompt: `[DUMMY TIU-${i}] Soal latihan Tes Intelegensia Umum dummy nomor ${i} tentang silogisme, numerik, dan analogi.`,
      explanation: `Pembahasan soal TIU dummy nomor ${i}: Jawaban A diperoleh melalui analisis logis dan pola numerik.`,
      options,
    })
  }

  // 3. TKP (45 soal weighted_choice, poin 1-5 tanpa duplikat)
  for (let i = 1; i <= 45; i++) {
    const qId = randomUUID()
    const options: OptionItem[] = [
      { id: randomUUID(), label: `Pilihan Sangat Baik (5 Poin) - Respon paling profesional untuk situasi ${i}`, isCorrect: false, scoreValue: 5 },
      { id: randomUUID(), label: `Pilihan Baik (4 Poin) - Respon cukup solutif untuk situasi ${i}`, isCorrect: false, scoreValue: 4 },
      { id: randomUUID(), label: `Pilihan Netral (3 Poin) - Respon pasif atau standar untuk situasi ${i}`, isCorrect: false, scoreValue: 3 },
      { id: randomUUID(), label: `Pilihan Kurang (2 Poin) - Respon kurang tepat untuk situasi ${i}`, isCorrect: false, scoreValue: 2 },
      { id: randomUUID(), label: `Pilihan Buruk (1 Poin) - Respon tidak solutif atau menghindar untuk situasi ${i}`, isCorrect: false, scoreValue: 1 },
    ]
    questions.push({
      id: qId,
      topicSlug: 'tkp',
      subtopicSlug: tkpSubtopics[(i - 1) % tkpSubtopics.length],
      questionType: 'weighted_choice',
      prompt: `[DUMMY TKP-${i}] Soal latihan Tes Karakteristik Pribadi dummy nomor ${i} tentang orientasi pelayanan dan integritas kerja.`,
      explanation: `Pembahasan soal TKP dummy nomor ${i}: Sikap proaktif dan bertanggung jawab mendapatkan poin tertinggi (5).`,
      options,
    })
  }

  // Hitung poin maksimal secara dinamis dari soal
  const topicMaxPoints = new Map<string, number>()
  for (const q of questions) {
    const current = topicMaxPoints.get(q.topicSlug) ?? 0
    const qMax = q.questionType === 'weighted_choice'
      ? Math.max(...q.options.map((opt: OptionItem) => opt.scoreValue ?? 0))
      : scoringConfig.pointsPerCorrect
    topicMaxPoints.set(q.topicSlug, current + qMax)
  }

  const calculatedTwkMax = topicMaxPoints.get('twk') ?? 0
  const calculatedTiuMax = topicMaxPoints.get('tiu') ?? 0
  const calculatedTkpMax = topicMaxPoints.get('tkp') ?? 0
  const calculatedTotalMax = calculatedTwkMax + calculatedTiuMax + calculatedTkpMax

  console.info(`[seed-skd-tryout] Menghitung maksimal poin dinamis:`)
  console.info(`  TWK (30 soal * 5) = ${calculatedTwkMax}`)
  console.info(`  TIU (35 soal * 5) = ${calculatedTiuMax}`)
  console.info(`  TKP (45 soal * 5) = ${calculatedTkpMax}`)
  console.info(`  Total             = ${calculatedTotalMax}`)

  // Assert dari hasil hitung, bukan hardcode
  assert.equal(calculatedTwkMax, 150, 'TWK max points harus 150 (30 x 5)')
  assert.equal(calculatedTiuMax, 175, 'TIU max points harus 175 (35 x 5)')
  assert.equal(calculatedTkpMax, 225, 'TKP max points harus 225 (45 x 5)')
  assert.equal(calculatedTotalMax, 550, 'Total SKD max points harus 550')
  assert.equal(questions.length, 110, 'Jumlah soal SKD harus tepat 110')

  const sectionId = randomUUID()
  const input: TryoutExamInput = {
    title: 'Simulasi SKD CPNS Dummy (Standar BKN)',
    slug: SLUG,
    description: 'Simulasi Seleksi Kompetensi Dasar CPNS dummy 110 soal (30 TWK, 35 TIU, 45 TKP) 100 menit dengan scoring profile SKD CPNS.',
    category: 'Persiapan CPNS',
    instructions: 'Kerjakan seluruh 110 soal dalam waktu 100 menit. Tidak ada pengurangan nilai untuk jawaban yang salah atau kosong.',
    accessType: 'free',
    creditPrice: 0,
    discountCreditPrice: null,
    discountStartsAt: null,
    discountEndsAt: null,
    mode: 'practice',
    simulationOpensAt: null,
    simulationClosesAt: null,
    durationMinutes: 100,
    passingScore: 0,
    scoringConfig,
    attemptLimit: null,
    shuffleQuestions: false,
    status: 'draft',
    content: [
      {
        id: sectionId,
        sectionless: true,
        topicSlug: 'twk',
        title: 'Seleksi Kompetensi Dasar (SKD)',
        description: 'Simulasi 100 menit tanpa jeda antar-section, navigasi bebas ke semua soal.',
        durationMinutes: 100,
        breakDurationMinutes: 0,
        questions,
      },
    ],
  }

  console.info('[seed-skd-tryout] Menyimpan exam lewat createTryoutExam...')
  const created = await createTryoutExam(input, authorId)
  console.info(`[seed-skd-tryout] Sukses membuat exam SKD CPNS dummy: ID=${created.id}, Slug=${created.slug}, Status=${created.status}`)
}

seed()
  .then(() => {
    console.info('[seed-skd-tryout] Seed selesai.')
  })
  .catch((err) => {
    console.error('[seed-skd-tryout] Gagal seed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await sql.end()
  })
