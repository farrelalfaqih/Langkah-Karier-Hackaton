import { z } from 'zod'

export const TRYOUT_CATEGORIES = [
  'Persiapan CPNS',
  'Seleksi BUMN',
  'Psikotes Kerja',
  'Tes Kemampuan Umum',
] as const


export const TRYOUT_ACCESS_TYPES = [
  { value: 'free', label: 'Gratis', description: 'Dapat dibuka semua pengguna tanpa memotong Kredit.' },
  { value: 'premium', label: 'Premium', description: 'Termasuk Langkah Go atau dapat dibeli permanen dengan Kredit.' },
  { value: 'credit_only', label: 'Eksklusif Kredit', description: 'Hanya dapat dibeli permanen dengan Kredit, termasuk bagi pelanggan Langkah Go.' },
] as const

export const TryoutAccessTypeSchema = z.enum(TRYOUT_ACCESS_TYPES.map((item) => item.value) as [
  (typeof TRYOUT_ACCESS_TYPES)[number]['value'],
  ...(typeof TRYOUT_ACCESS_TYPES)[number]['value'][],
])

export const TRYOUT_SCORING_PROFILES = ['standard', 'skd_cpns'] as const

export const SKD_TOPIC_SLUGS = ['twk', 'tiu', 'tkp'] as const

export const SKD_PACKAGE_TYPES = ['full', 'topic'] as const

export const SkdTopicSlugSchema = z.enum(SKD_TOPIC_SLUGS)

export const SkdPackageTypeSchema = z.enum(SKD_PACKAGE_TYPES)

export const TRYOUT_MODES = ['practice', 'simulation'] as const

export const TryoutModeSchema = z.enum(TRYOUT_MODES, {
  error: 'Pilih mode tryout yang tersedia.',
})

export const TryoutScoringProfileSchema = z.enum(TRYOUT_SCORING_PROFILES, {
  error: 'Pilih aturan penilaian yang tersedia.',
})

export const TryoutScoringThresholdSchema = z.object({
  topicSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  passingScore: z.number().int().min(0).max(1_000),
})

export const TryoutScoringConfigSchema = z.object({
  profile: TryoutScoringProfileSchema,
  skdPackageType: SkdPackageTypeSchema.optional(),
  skdTopics: z.array(SkdTopicSlugSchema).max(3).optional(),
  pointsPerCorrect: z.number().int().min(1).max(100).optional(),
  thresholds: z.array(TryoutScoringThresholdSchema).max(20).default([]),
  totalPassingScore: z.number().int().min(0).max(1_000).optional(),
}).superRefine((config, context) => {
  if (config.profile === 'standard') {
    if (config.thresholds.length > 0) {
      context.addIssue({ code: 'custom', message: 'Profil standard tidak memakai ambang per topik.', path: ['thresholds'] })
    }
    if (config.totalPassingScore !== undefined) {
      context.addIssue({ code: 'custom', message: 'Profil standard tidak memakai ambang total.', path: ['totalPassingScore'] })
    }
    if (config.pointsPerCorrect !== undefined) {
      context.addIssue({ code: 'custom', message: 'Profil standard tidak memakai poin per jawaban benar.', path: ['pointsPerCorrect'] })
    }
    if (config.skdPackageType !== undefined || config.skdTopics !== undefined) {
      context.addIssue({ code: 'custom', message: 'Profil standard tidak memakai jenis paket SKD.', path: ['skdPackageType'] })
    }
    return
  }

  if (config.pointsPerCorrect === undefined) {
    context.addIssue({ code: 'custom', message: 'Poin per jawaban benar wajib diisi untuk SKD CPNS.', path: ['pointsPerCorrect'] })
  }

  if (config.skdTopics && new Set(config.skdTopics).size !== config.skdTopics.length) {
    context.addIssue({ code: 'custom', message: 'Materi SKD tidak boleh duplikat.', path: ['skdTopics'] })
  }

  if (config.skdPackageType === 'topic') {
    if (config.thresholds.length > 0) {
      context.addIssue({ code: 'custom', message: 'Paket latihan per materi tidak memakai ambang per topik.', path: ['thresholds'] })
    }
    if (config.totalPassingScore !== undefined) {
      context.addIssue({ code: 'custom', message: 'Paket latihan per materi tidak memakai ambang total.', path: ['totalPassingScore'] })
    }
    return
  }

  if (config.thresholds.length === 0) {
    context.addIssue({ code: 'custom', message: 'SKD CPNS memerlukan ambang batas per topik.', path: ['thresholds'] })
  }
  const seen = new Set<string>()
  config.thresholds.forEach((threshold, index) => {
    if (seen.has(threshold.topicSlug)) {
      context.addIssue({ code: 'custom', message: 'Topik ambang batas tidak boleh duplikat.', path: ['thresholds', index, 'topicSlug'] })
    }
    seen.add(threshold.topicSlug)
  })
})

export type TryoutScoringConfig = z.infer<typeof TryoutScoringConfigSchema>

export const TRYOUT_TOPICS = [
  { slug: 'twk', name: 'Tes Wawasan Kebangsaan (TWK)', categories: ['Persiapan CPNS'] },
  { slug: 'tiu', name: 'Tes Intelegensia Umum (TIU)', categories: ['Persiapan CPNS'] },
  { slug: 'tkp', name: 'Tes Karakteristik Pribadi (TKP)', categories: ['Persiapan CPNS'] },
  { slug: 'kemampuan-dasar-bumn', name: 'Tes Kemampuan Dasar BUMN', categories: ['Seleksi BUMN'] },
  { slug: 'core-values-bumn', name: 'Core Values BUMN', categories: ['Seleksi BUMN'] },
  { slug: 'verbal', name: 'Verbal', categories: ['Psikotes Kerja', 'Tes Kemampuan Umum'] },
  { slug: 'numerik', name: 'Numerik', categories: ['Psikotes Kerja', 'Seleksi BUMN', 'Tes Kemampuan Umum'] },
  { slug: 'logika-penalaran', name: 'Logika & Penalaran', categories: ['Psikotes Kerja', 'Tes Kemampuan Umum'] },
  { slug: 'spasial-figural', name: 'Spasial & Figural', categories: ['Psikotes Kerja', 'Tes Kemampuan Umum'] },
  { slug: 'bahasa-inggris', name: 'Bahasa Inggris', categories: ['Seleksi BUMN', 'Tes Kemampuan Umum'] },
  { slug: 'kepribadian', name: 'Kepribadian', categories: ['Psikotes Kerja'] },
] as const satisfies ReadonlyArray<{
  slug: string
  name: string
  categories: readonly (typeof TRYOUT_CATEGORIES)[number][]
}>

export const TryoutCategorySchema = z.enum(TRYOUT_CATEGORIES, {
  error: 'Pilih klasifikasi tryout yang tersedia.',
})

export function normalizeTryoutCategory(value: string) {
  const parsed = TryoutCategorySchema.safeParse(value)
  if (parsed.success) return parsed.data
  if (['Tes Wawasan Kebangsaan', 'Tes Intelegensia Umum', 'Tes Inteligensia Umum', 'Tes Intelegensi Umum', 'Tes Karakteristik Pribadi'].includes(value)) return 'Persiapan CPNS'
  if (value === 'Seleksi BUMN') return 'Seleksi BUMN'
  if (value === 'Psikotes Kerja') return 'Psikotes Kerja'
  return 'Tes Kemampuan Umum'
}

export function getTryoutTopics(category: (typeof TRYOUT_CATEGORIES)[number]) {
  return TRYOUT_TOPICS.filter((topic) => topic.categories.some((item) => item === category))
}

export function inferTryoutTopicSlug(category: string, sectionTitle = '') {
  const normalized = `${sectionTitle} ${category}`.toLocaleLowerCase('id-ID')
  if (/\btwk\b|wawasan kebangsaan/.test(normalized)) return 'twk'
  if (/\btiu\b|intel[ei]gensi[ae]? umum/.test(normalized)) return 'tiu'
  if (/\btkp\b|karakteristik pribadi/.test(normalized)) return 'tkp'
  if (/kepribadian|personality/.test(normalized)) return 'kepribadian'
  if (/spasial|figural/.test(normalized)) return 'spasial-figural'
  if (/bahasa inggris|english/.test(normalized)) return 'bahasa-inggris'
  if (/numerik|angka|aritmetika/.test(normalized)) return 'numerik'
  if (/verbal|bahasa/.test(normalized)) return 'verbal'
  if (/bumn/.test(normalized)) return 'kemampuan-dasar-bumn'
  return 'logika-penalaran'
}

export const TryoutOptionSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(1, 'Pilihan jawaban tidak boleh kosong.').max(500),
  isCorrect: z.boolean(),
  scoreValue: z.number().int().min(0).max(100).nullable().optional(),
})

export const TryoutQuestionSchema = z.object({
  id: z.string().uuid(),
  topicSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).default('logika-penalaran'),
  subtopicSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).nullable().optional(),
  questionType: z.enum(['single_correct', 'weighted_choice']).default('single_correct'),
  prompt: z.string().max(4_000).refine((value) => value.trim().length >= 5, 'Pertanyaan minimal 5 karakter.'),
  questionImageId: z.string().uuid().nullable().optional(),
  explanation: z.string().max(6_000).refine((value) => value.trim().length >= 5, 'Pembahasan minimal 5 karakter.'),
  explanationImageId: z.string().uuid().nullable().optional(),
  options: z.array(TryoutOptionSchema).min(2).max(6),
}).superRefine((question, context) => {
  if (question.questionType === 'single_correct' && question.options.filter((option) => option.isCorrect).length !== 1) {
    context.addIssue({ code: 'custom', message: 'Setiap soal harus memiliki tepat satu jawaban benar.', path: ['options'] })
  }
  if (question.questionType === 'weighted_choice' && question.options.some((option) => option.scoreValue == null)) {
    context.addIssue({ code: 'custom', message: 'Setiap pilihan pada soal berbobot harus memiliki nilai.', path: ['options'] })
  }
  if (new Set(question.options.map((option) => option.id)).size !== question.options.length) {
    context.addIssue({ code: 'custom', message: 'ID pilihan jawaban harus unik.', path: ['options'] })
  }
})

export type TryoutQuestion = z.infer<typeof TryoutQuestionSchema>

export const TryoutSectionSchema = z.object({
  id: z.string().uuid(),
  sectionless: z.boolean().optional(),
  topicSlug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).default('logika-penalaran'),
  title: z.string().trim().min(2, 'Judul section minimal 2 karakter.').max(120),
  description: z.string().trim().max(600),
  durationMinutes: z.number().int('Durasi section harus berupa menit bulat.').min(1).max(300).default(30),
  breakDurationMinutes: z.number().int('Jeda section harus berupa menit bulat.').min(0).max(30).default(0),
  questions: z.array(TryoutQuestionSchema).min(1, 'Daftar harus memiliki minimal satu soal.').max(300),
})

export const TryoutQuestionSaveSchema = z.object({
  section: TryoutSectionSchema.omit({ questions: true }),
  sectionIndex: z.number().int().min(0).max(11),
  questionIndex: z.number().int().min(0).max(299),
  question: TryoutQuestionSchema,
})

export type TryoutQuestionSaveInput = z.infer<typeof TryoutQuestionSaveSchema>

export const TryoutExamInputSchema = z.object({
  title: z.string().trim().min(5).max(200),
  slug: z.string().trim().min(3).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.'),
  description: z.string().trim().min(20).max(700),
  category: TryoutCategorySchema,
  instructions: z.string().trim().min(20).max(4_000),
  accessType: TryoutAccessTypeSchema.default('credit_only'),
  creditPrice: z.number().int('Harga harus berupa Kredit bulat.').min(0).max(100).default(2),
  discountCreditPrice: z.number().int().min(0).max(99).nullable().default(null),
  discountStartsAt: z.string().datetime({ offset: true }).nullable().default(null),
  discountEndsAt: z.string().datetime({ offset: true }).nullable().default(null),
  mode: TryoutModeSchema.default('practice'),
  simulationOpensAt: z.string().datetime({ offset: true }).nullable().default(null),
  simulationClosesAt: z.string().datetime({ offset: true }).nullable().default(null),
  durationMinutes: z.number().int().min(1).max(300),
  passingScore: z.number().int().min(0).max(100),
  scoringConfig: TryoutScoringConfigSchema.nullable().optional().default(null),
  attemptLimit: z.number().int('Kesempatan harus berupa angka bulat.').min(1).max(20).nullable().default(null),
  shuffleQuestions: z.boolean(),
  status: z.enum(['draft', 'published']),
  content: z.array(TryoutSectionSchema).min(1, 'Tryout harus memiliki minimal satu section.').max(12),
}).superRefine((exam, context) => {
  if (exam.accessType === 'free' && exam.creditPrice !== 0) {
    context.addIssue({ code: 'custom', message: 'Modul Gratis harus memiliki harga 0 Kredit.', path: ['creditPrice'] })
  }
  if (exam.accessType !== 'free' && exam.creditPrice < 1) {
    context.addIssue({ code: 'custom', message: 'Paket berbayar minimal 1 Kredit.', path: ['creditPrice'] })
  }
  const hasDiscountPrice = exam.discountCreditPrice !== null
  const hasDiscountStart = exam.discountStartsAt !== null
  const hasDiscountEnd = exam.discountEndsAt !== null
  if (hasDiscountPrice && (exam.creditPrice === 0 || exam.discountCreditPrice! >= exam.creditPrice)) {
    context.addIssue({ code: 'custom', message: 'Harga promo harus lebih rendah daripada harga normal.', path: ['discountCreditPrice'] })
  }
  if (hasDiscountPrice !== hasDiscountStart || hasDiscountPrice !== hasDiscountEnd) {
    context.addIssue({ code: 'custom', message: 'Harga, tanggal mulai, dan tanggal berakhir promo harus diisi bersamaan.', path: ['discountCreditPrice'] })
  }
  if (exam.discountStartsAt && exam.discountEndsAt && new Date(exam.discountStartsAt) >= new Date(exam.discountEndsAt)) {
    context.addIssue({ code: 'custom', message: 'Waktu berakhir promo harus setelah waktu mulai.', path: ['discountEndsAt'] })
  }
  if (exam.mode === 'simulation') {
    if (!exam.simulationOpensAt || !exam.simulationClosesAt) {
      context.addIssue({
        code: 'custom',
        message: 'Waktu buka dan waktu tutup simulasi wajib diisi.',
        path: [!exam.simulationOpensAt ? 'simulationOpensAt' : 'simulationClosesAt'],
      })
    } else if (new Date(exam.simulationClosesAt) <= new Date(exam.simulationOpensAt)) {
      context.addIssue({
        code: 'custom',
        message: 'Waktu tutup simulasi harus setelah waktu buka.',
        path: ['simulationClosesAt'],
      })
    }
  }
  if (exam.content.at(-1)?.breakDurationMinutes !== 0) {
    context.addIssue({ code: 'custom', message: 'Section terakhir tidak memerlukan jeda.', path: ['content', exam.content.length - 1, 'breakDurationMinutes'] })
  }
  if (exam.content.some((section) => section.sectionless) && (exam.content.length !== 1 || !exam.content[0]?.sectionless)) {
    context.addIssue({ code: 'custom', message: 'Tryout tanpa section harus memiliki satu daftar soal.', path: ['content'] })
  }
  const allowedTopicSlugs = new Set<string>(getTryoutTopics(exam.category).map((topic) => topic.slug))
  exam.content.forEach((section, sectionIndex) => {
    if (!section.sectionless && section.questions.length > 100) {
      context.addIssue({ code: 'custom', message: 'Setiap section maksimal 100 soal.', path: ['content', sectionIndex, 'questions'] })
    }
    if (!allowedTopicSlugs.has(section.topicSlug)) {
      context.addIssue({ code: 'custom', message: 'Section tidak sesuai dengan kategori paket.', path: ['content', sectionIndex, 'topicSlug'] })
    }
    section.questions.forEach((question, questionIndex) => {
      if (!allowedTopicSlugs.has(question.topicSlug)) {
        context.addIssue({ code: 'custom', message: 'Materi soal tidak sesuai dengan kategori paket.', path: ['content', sectionIndex, 'questions', questionIndex, 'topicSlug'] })
      } else if (!section.sectionless && question.topicSlug !== section.topicSlug) {
        context.addIssue({ code: 'custom', message: 'Materi soal harus mengikuti section.', path: ['content', sectionIndex, 'questions', questionIndex, 'topicSlug'] })
      }
    })
  })
  const questions = exam.content.flatMap((section) => section.questions)
  if (questions.length > 300) context.addIssue({ code: 'custom', message: 'Total soal maksimal 300.', path: ['content'] })
  const ids = [
    ...exam.content.map((section) => section.id),
    ...questions.map((question) => question.id),
    ...questions.flatMap((question) => question.options.map((option) => option.id)),
  ]
  if (new Set(ids).size !== ids.length) context.addIssue({ code: 'custom', message: 'Setiap section, soal, dan pilihan harus memiliki ID unik.', path: ['content'] })
})

export const TryoutSubmissionSchema = z.object({
  attemptId: z.string().uuid().optional(),
  answers: z.record(z.string().uuid(), z.string().uuid()).refine((answers) => Object.keys(answers).length <= 300, 'Jawaban melebihi batas.'),
})

export const TryoutAttemptProgressSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.record(z.string().uuid(), z.string().uuid()).refine((answers) => Object.keys(answers).length <= 300, 'Jawaban melebihi batas.'),
  currentQuestionIndex: z.number().int().min(0).max(299),
})

export const TryoutAttemptTransitionSchema = TryoutAttemptProgressSchema.extend({
  action: z.enum(['finish_section', 'skip_break']),
  // TODO: setelah semua peserta memakai JS terbaru, wajibkan phase dan sectionIndex lagi.
  // Saat ini dibuat opsional agar peserta dengan JS lama yang sedang mengerjakan saat
  // deploy tidak gagal di transisi (tanpa deteksi stale).
  phase: z.enum(['section', 'break']).optional(),
  sectionIndex: z.number().int().min(0).max(11).optional(),
})

export type TryoutExamInput = z.infer<typeof TryoutExamInputSchema>

export function getTryoutTotalDuration(content: TryoutExamInput['content']) {
  return content.reduce((total, section) => total + section.durationMinutes, 0)
}

type TryoutPricingSource = {
  creditPrice: number
  discountCreditPrice?: number | null
  discountStartsAt?: string | Date | null
  discountEndsAt?: string | Date | null
}

export function getTryoutPricing(source: TryoutPricingSource, now = new Date()) {
  const startsAt = source.discountStartsAt ? new Date(source.discountStartsAt) : null
  const endsAt = source.discountEndsAt ? new Date(source.discountEndsAt) : null
  const promotionActive = source.discountCreditPrice !== null
    && source.discountCreditPrice !== undefined
    && startsAt !== null
    && endsAt !== null
    && startsAt <= now
    && now < endsAt
  const effectiveCreditPrice = promotionActive ? source.discountCreditPrice! : source.creditPrice
  return {
    listCreditPrice: source.creditPrice,
    effectiveCreditPrice,
    promotionActive,
    discountPercentage: promotionActive && source.creditPrice > 0
      ? Math.round(((source.creditPrice - effectiveCreditPrice) / source.creditPrice) * 100)
      : 0,
    discountStartsAt: startsAt,
    discountEndsAt: endsAt,
  }
}

export function parseStoredTryoutExam(input: Record<string, unknown>) {
  const category = normalizeTryoutCategory(String(input.category ?? ''))
  const accessType = input.accessType === 'free' || input.accessType === 'premium' || input.accessType === 'credit_only'
    ? input.accessType
    : Number(input.creditPrice ?? 2) === 0
      ? 'free'
      : 'credit_only'
  const categoryTopics = getTryoutTopics(category)
  const allowedTopicSlugs = new Set<string>(categoryTopics.map((topic) => topic.slug))
  const content = Array.isArray(input.content)
    ? input.content.map((sectionValue) => {
        const section = sectionValue && typeof sectionValue === 'object' ? sectionValue as Record<string, unknown> : {}
        const sectionTitle = String(section.title ?? '')
        const rawQuestions = Array.isArray(section.questions) ? section.questions : []
        const firstStoredQuestionTopic = rawQuestions.find((questionValue) => {
          if (!questionValue || typeof questionValue !== 'object') return false
          return allowedTopicSlugs.has(String((questionValue as Record<string, unknown>).topicSlug ?? ''))
        }) as Record<string, unknown> | undefined
        const storedSectionTopic = typeof section.topicSlug === 'string' ? section.topicSlug : ''
        const inferredTopic = inferTryoutTopicSlug(category, sectionTitle)
        const sectionTopicSlug = allowedTopicSlugs.has(storedSectionTopic)
          ? storedSectionTopic
          : allowedTopicSlugs.has(String(firstStoredQuestionTopic?.topicSlug ?? ''))
            ? String(firstStoredQuestionTopic?.topicSlug)
            : allowedTopicSlugs.has(inferredTopic)
              ? inferredTopic
              : categoryTopics[0]?.slug ?? 'logika-penalaran'
        const sectionTopicName = categoryTopics.find((topic) => topic.slug === sectionTopicSlug)?.name ?? sectionTitle
        const questions = Array.isArray(section.questions)
          ? section.questions.map((questionValue) => {
              const question = questionValue && typeof questionValue === 'object' ? questionValue as Record<string, unknown> : {}
              return {
                ...question,
                topicSlug: section.sectionless && allowedTopicSlugs.has(String(question.topicSlug ?? '')) ? question.topicSlug : sectionTopicSlug,
                subtopicSlug: typeof question.subtopicSlug === 'string' && question.subtopicSlug.trim() ? question.subtopicSlug.trim() : null,
                questionType: typeof question.questionType === 'string' ? question.questionType : 'single_correct',
              }
            })
          : section.questions
        return { ...section, topicSlug: sectionTopicSlug, title: section.sectionless ? 'Soal Tryout' : sectionTopicName, questions }
      })
    : input.content
  const scoringConfig = input.scoringConfig ?? input.scoring_config ?? null
  const mode = input.mode === 'simulation' ? 'simulation' : 'practice'
  const rawOpensAt = input.simulationOpensAt ?? input.simulation_opens_at ?? null
  const rawClosesAt = input.simulationClosesAt ?? input.simulation_closes_at ?? null
  const simulationOpensAt = rawOpensAt instanceof Date
    ? rawOpensAt.toISOString()
    : (typeof rawOpensAt === 'string' && rawOpensAt.trim() ? rawOpensAt : null)
  const simulationClosesAt = rawClosesAt instanceof Date
    ? rawClosesAt.toISOString()
    : (typeof rawClosesAt === 'string' && rawClosesAt.trim() ? rawClosesAt : null)
  return TryoutExamInputSchema.safeParse({
    ...input,
    category,
    accessType,
    content,
    scoringConfig,
    mode,
    simulationOpensAt,
    simulationClosesAt,
  })
}

export function slugifyTryoutTitle(value: string) {
  return value.toLocaleLowerCase('id-ID').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 180)
}
