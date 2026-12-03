import { z } from 'zod'

import {
  careerLevelSchema,
  employmentTypeSchema,
  jobPayloadSchema,
  jobUrlSchema,
  workModeSchema,
} from './contracts/ingest-v2'

const MAX_JOB_FORM_BYTES = 6 * 1024 * 1024
const datePattern = /^\d{4}-\d{2}-\d{2}$/

export const MANUAL_JOB_PROVIDER = 'manual'
export const MANUAL_JOB_NAMESPACE = 'admin'

const ManualJobInputSchema = z.object({
  title: z.string().trim().min(3, 'Judul lowongan minimal 3 karakter.').max(200),
  company: z.string().trim().min(2, 'Nama perusahaan minimal 2 karakter.').max(200),
  city: z.string().trim().max(160),
  locationText: z.string().trim().min(2, 'Lokasi wajib diisi.').max(300),
  descriptionText: z.string().trim().min(20, 'Deskripsi minimal 20 karakter.').max(20_000)
    .refine((value) => !/<\/?[a-z][^>]*>/i.test(value), 'Gunakan teks biasa, bukan HTML.'),
  employmentType: employmentTypeSchema,
  workMode: workModeSchema,
  careerLevel: careerLevelSchema,
  applicationMethod: z.enum(['website', 'email']),
  applyUrl: z.string().trim().max(2048),
  applicationEmail: z.string().trim().max(254),
  expiresOn: z.string().regex(datePattern, 'Tanggal penutupan tidak valid.'),
  status: z.enum(['active', 'closed']),
  descriptionImageAlt: z.string().trim().max(200),
}).superRefine((value, context) => {
  if (value.applicationMethod === 'website' && !jobUrlSchema.safeParse(value.applyUrl).success) {
    context.addIssue({ code: 'custom', path: ['applyUrl'], message: 'Tautan melamar harus berupa URL HTTPS yang valid.' })
  }
  if (value.applicationMethod === 'email' && !z.email().safeParse(value.applicationEmail).success) {
    context.addIssue({ code: 'custom', path: ['applicationEmail'], message: 'Email tujuan lamaran tidak valid.' })
  }
})

export type ManualJobPayload = Omit<z.infer<typeof jobPayloadSchema>, 'sourceUrl' | 'applyUrl'> & {
  sourceUrl: string | null
  applyUrl: string | null
  applicationEmail: string | null
}

export type ManualJobInput = z.infer<typeof ManualJobInputSchema> & {
  skills: string[]
  expiresAt: Date
}

export function parseManualJobForm(form: FormData, now = new Date()) {
  const parsed = ManualJobInputSchema.safeParse({
    title: String(form.get('title') ?? ''),
    company: String(form.get('company') ?? ''),
    city: String(form.get('city') ?? ''),
    locationText: String(form.get('locationText') ?? ''),
    descriptionText: String(form.get('descriptionText') ?? ''),
    employmentType: String(form.get('employmentType') ?? ''),
    workMode: String(form.get('workMode') ?? ''),
    careerLevel: String(form.get('careerLevel') ?? ''),
    applicationMethod: String(form.get('applicationMethod') ?? 'website'),
    applyUrl: String(form.get('applyUrl') ?? ''),
    applicationEmail: String(form.get('applicationEmail') ?? ''),
    expiresOn: String(form.get('expiresOn') ?? ''),
    status: String(form.get('status') ?? 'active'),
    descriptionImageAlt: String(form.get('descriptionImageAlt') ?? ''),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data lowongan tidak valid.' } as const
  }

  const expiresAt = new Date(`${parsed.data.expiresOn}T23:59:59.999+07:00`)
  if (Number.isNaN(expiresAt.getTime())) return { error: 'Tanggal penutupan tidak valid.' } as const
  if (parsed.data.status === 'active' && expiresAt.getTime() <= now.getTime()) {
    return { error: 'Tanggal penutupan lowongan aktif harus setelah waktu saat ini.' } as const
  }

  const skills = Array.from(new Set(String(form.get('skills') ?? '')
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean)))
    .slice(0, 60)

  if (skills.some((skill) => skill.length > 100)) {
    return { error: 'Setiap keahlian maksimal 100 karakter.' } as const
  }

  return { data: { ...parsed.data, skills, expiresAt } } as const
}

export function manualJobPayload(input: ManualJobInput, now = new Date()): ManualJobPayload {
  const common = jobPayloadSchema.omit({ sourceUrl: true, applyUrl: true }).parse({
    title: input.title,
    company: input.company,
    descriptionText: input.descriptionText,
    countryCode: 'ID',
    city: input.city || null,
    locationText: input.locationText,
    employmentType: input.employmentType,
    workMode: input.workMode,
    careerLevel: input.careerLevel,
    salary: null,
    skills: input.skills,
    publishedAt: now.toISOString(),
    sourceExpiresAt: input.expiresAt.toISOString(),
  })
  return {
    ...common,
    sourceUrl: input.applicationMethod === 'website' ? input.applyUrl : null,
    applyUrl: input.applicationMethod === 'website' ? input.applyUrl : null,
    applicationEmail: input.applicationMethod === 'email' ? input.applicationEmail.toLowerCase() : null,
  }
}

export function isManualJobFormTooLarge(request: Request) {
  const value = request.headers.get('content-length')
  if (!value) return false
  const bytes = Number(value)
  return Number.isFinite(bytes) && bytes > MAX_JOB_FORM_BYTES
}

