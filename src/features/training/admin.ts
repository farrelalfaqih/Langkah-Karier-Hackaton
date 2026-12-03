import { z } from 'zod'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const MAX_TRAINING_FORM_BYTES = 6 * 1024 * 1024

export const trainingCategorySchema = z.enum(['technology', 'business', 'career', 'language', 'design', 'other'])
export const trainingDeliveryModeSchema = z.enum(['online', 'offline', 'hybrid'])
export const trainingLevelSchema = z.enum(['all', 'beginner', 'intermediate', 'advanced'])
export const trainingFeeTypeSchema = z.enum(['free', 'paid'])
export const trainingStatusSchema = z.enum(['draft', 'published'])

export const trainingCategoryLabels: Record<z.infer<typeof trainingCategorySchema>, string> = {
  technology: 'Teknologi',
  business: 'Bisnis & Manajemen',
  career: 'Persiapan Karier',
  language: 'Bahasa',
  design: 'Desain & Kreatif',
  other: 'Lainnya',
}

export const trainingModeLabels: Record<z.infer<typeof trainingDeliveryModeSchema>, string> = {
  online: 'Online',
  offline: 'Offline',
  hybrid: 'Hybrid',
}

const formSchema = z.object({
  title: z.string().trim().min(3, 'Judul program minimal 3 karakter.').max(200),
  slug: z.string().trim().min(3).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.'),
  providerName: z.string().trim().min(2, 'Nama penyelenggara wajib diisi.').max(200),
  category: trainingCategorySchema,
  deliveryMode: trainingDeliveryModeSchema,
  city: z.string().trim().max(160),
  locationText: z.string().trim().max(300),
  level: trainingLevelSchema,
  durationText: z.string().trim().min(2, 'Durasi program wajib diisi.').max(120),
  feeType: trainingFeeTypeSchema,
  priceAmount: z.string().trim(),
  certificateAvailable: z.boolean(),
  description: z.string().trim().min(30, 'Deskripsi minimal 30 karakter.').max(30_000)
    .refine((value) => !/<\/?[a-z][^>]*>/i.test(value), 'Gunakan teks biasa, bukan HTML.'),
  registrationUrl: z.string().trim().url('Tautan pendaftaran tidak valid.').max(2048)
    .refine((value) => value.startsWith('https://'), 'Tautan pendaftaran wajib menggunakan HTTPS.'),
  startOn: z.string().trim().refine((value) => !value || datePattern.test(value), 'Tanggal mulai tidak valid.'),
  registrationDeadlineOn: z.string().regex(datePattern, 'Batas pendaftaran tidak valid.'),
  status: trainingStatusSchema,
  imageAlt: z.string().trim().max(200),
}).superRefine((value, context) => {
  if (value.deliveryMode !== 'online' && value.locationText.length < 2) {
    context.addIssue({ code: 'custom', path: ['locationText'], message: 'Lokasi wajib diisi untuk program offline atau hybrid.' })
  }
  if (value.startOn && value.registrationDeadlineOn && value.registrationDeadlineOn > value.startOn) {
    context.addIssue({ code: 'custom', path: ['registrationDeadlineOn'], message: 'Batas pendaftaran tidak boleh melewati tanggal mulai program.' })
  }
  if (value.feeType === 'paid') {
    const amount = Number(value.priceAmount)
    if (!Number.isInteger(amount) || amount < 1 || amount > 100_000_000) {
      context.addIssue({ code: 'custom', path: ['priceAmount'], message: 'Harga berbayar harus berupa angka antara Rp1 dan Rp100.000.000.' })
    }
  }
})

export type TrainingFormInput = Omit<z.infer<typeof formSchema>, 'priceAmount' | 'startOn' | 'registrationDeadlineOn'> & {
  priceAmount: number | null
  topics: string[]
  startAt: Date | null
  registrationDeadline: Date
}

export function slugifyTrainingTitle(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 180)
}

export function parseTrainingForm(form: FormData, now = new Date()) {
  const parsed = formSchema.safeParse({
    title: String(form.get('title') ?? ''),
    slug: String(form.get('slug') ?? ''),
    providerName: String(form.get('providerName') ?? ''),
    category: String(form.get('category') ?? ''),
    deliveryMode: String(form.get('deliveryMode') ?? ''),
    city: String(form.get('city') ?? ''),
    locationText: String(form.get('locationText') ?? ''),
    level: String(form.get('level') ?? ''),
    durationText: String(form.get('durationText') ?? ''),
    feeType: String(form.get('feeType') ?? ''),
    priceAmount: String(form.get('priceAmount') ?? ''),
    certificateAvailable: form.get('certificateAvailable') === 'true',
    description: String(form.get('description') ?? ''),
    registrationUrl: String(form.get('registrationUrl') ?? ''),
    startOn: String(form.get('startOn') ?? ''),
    registrationDeadlineOn: String(form.get('registrationDeadlineOn') ?? ''),
    status: String(form.get('status') ?? ''),
    imageAlt: String(form.get('imageAlt') ?? ''),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Data pelatihan tidak valid.' } as const

  const registrationDeadline = new Date(`${parsed.data.registrationDeadlineOn}T23:59:59.999+07:00`)
  const startAt = parsed.data.startOn ? new Date(`${parsed.data.startOn}T00:00:00.000+07:00`) : null
  if (Number.isNaN(registrationDeadline.getTime()) || (startAt && Number.isNaN(startAt.getTime()))) {
    return { error: 'Tanggal program tidak valid.' } as const
  }
  if (parsed.data.status === 'published' && registrationDeadline <= now) {
    return { error: 'Batas pendaftaran program yang diterbitkan harus setelah waktu saat ini.' } as const
  }

  if (startAt && registrationDeadline > startAt) {
    return { error: 'Batas pendaftaran tidak boleh melewati tanggal mulai program.' } as const
  }

  const topics = Array.from(new Set(String(form.get('topics') ?? '').split(',').map((item) => item.trim()).filter(Boolean))).slice(0, 30)
  if (topics.some((topic) => topic.length > 80)) return { error: 'Setiap topik maksimal 80 karakter.' } as const

  const { startOn: _startOn, registrationDeadlineOn: _registrationDeadlineOn, ...data } = parsed.data

  return { data: {
    ...data,
    city: parsed.data.deliveryMode === 'online' ? '' : parsed.data.city,
    locationText: parsed.data.deliveryMode === 'online' ? 'Online' : parsed.data.locationText,
    priceAmount: parsed.data.feeType === 'paid' ? Number(parsed.data.priceAmount) : null,
    topics,
    startAt,
    registrationDeadline,
  } satisfies TrainingFormInput } as const
}

export function isTrainingFormTooLarge(request: Request) {
  const bytes = Number(request.headers.get('content-length'))
  return Number.isFinite(bytes) && bytes > MAX_TRAINING_FORM_BYTES
}
