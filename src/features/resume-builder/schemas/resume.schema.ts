import { z } from 'zod'

import { RESUME_DATE_FORMATS, RESUME_SECTION_KEYS, RESUME_TEMPLATE_KEYS } from '../types'

const trimmedText = (max: number) => z.string().trim().max(max)

const experienceSchema = z.object({
  id: z.string().min(1).max(80),
  company: trimmedText(160),
  role: trimmedText(160),
  location: trimmedText(160).default(''),
  experienceType: trimmedText(80).default('Pekerjaan Tetap').transform((value) => value === 'Proyek' ? 'Lainnya' : value),
  startDate: trimmedText(30),
  endDate: trimmedText(30),
  current: z.boolean(),
  description: trimmedText(3000),
})

const educationSchema = z.object({
  id: z.string().min(1).max(80),
  institution: trimmedText(180),
  degree: trimmedText(120),
  field: trimmedText(160),
  startYear: trimmedText(12),
  endYear: trimmedText(12),
  description: trimmedText(2000),
})

const projectSchema = z.object({
  id: z.string().min(1).max(80),
  name: trimmedText(180),
  role: trimmedText(160),
  link: trimmedText(500),
  description: trimmedText(2000),
})

const certificationSchema = z.object({
  id: z.string().min(1).max(80),
  name: trimmedText(180),
  issuer: trimmedText(180),
  year: trimmedText(12),
})

const organizationSchema = z.object({
  id: z.string().min(1).max(80),
  organization: trimmedText(180),
  role: trimmedText(160),
  startDate: trimmedText(30),
  endDate: trimmedText(30),
  current: z.boolean(),
  description: trimmedText(2000),
})

const organizationsSchema = z
  .array(z.union([organizationSchema, trimmedText(200)]))
  .max(30)
  .transform((items) => items.map((item, index) => typeof item === 'string'
    ? {
        id: `legacy-organization-${index}`,
        organization: item,
        role: '',
        startDate: '',
        endDate: '',
        current: false,
        description: '',
      }
    : item))

export const ResumeContentSchema = z.object({
  schemaVersion: z.literal(1),
  dateFormat: z.enum(RESUME_DATE_FORMATS).default('month-year-long'),
  language: z.enum(['id', 'en']).default('id'),
  experienceFormat: z.enum(['bullet', 'paragraph']).default('bullet'),
  organizationFormat: z.enum(['bullet', 'paragraph']).default('bullet'),
  projectFormat: z.enum(['bullet', 'paragraph']).default('bullet'),
  sectionOrder: z.array(z.enum(RESUME_SECTION_KEYS)).max(RESUME_SECTION_KEYS.length).refine((items) => new Set(items).size === items.length, 'Urutan bagian CV tidak boleh berulang.').optional(),
  target: z.object({
    role: trimmedText(160),
    careerLevel: trimmedText(80),
    jobDescription: trimmedText(5000),
  }),
  personal: z.object({
    fullName: trimmedText(160),
    email: z.string().trim().max(254),
    phone: trimmedText(50),
    location: trimmedText(180),
    linkedin: trimmedText(500),
    github: trimmedText(500).default(''),
    website: trimmedText(500),
  }),
  summary: trimmedText(3000),
  experiences: z.array(experienceSchema).max(20),
  education: z.array(educationSchema).max(20),
  skills: z.array(trimmedText(80)).max(50),
  languages: z.array(trimmedText(80)).max(20),
  projects: z.array(projectSchema).max(20),
  certifications: z.array(certificationSchema).max(30),
  organizations: organizationsSchema,
  links: z.array(trimmedText(500)).max(20),
})

export const CreateResumeSchema = z.object({
  title: trimmedText(160).optional(),
  templateKey: z.enum(RESUME_TEMPLATE_KEYS).optional(),
  sourceAnalysisId: z.string().uuid().optional().nullable(),
})

export const UpdateResumeSchema = z.object({
  title: trimmedText(160).min(2),
  templateKey: z.enum(RESUME_TEMPLATE_KEYS),
  editorStep: z.number().int().min(1).max(4),
  content: ResumeContentSchema,
})

export const ResumeDescriptionSectionSchema = z.enum([
  'experience',
  'education',
  'organization',
  'project',
])

export const ResumeDescriptionReviewSchema = z.object({
  qualitySummary: trimmedText(600).min(10),
  strengths: z.array(trimmedText(300).min(1)).max(5),
  suggestions: z.array(trimmedText(400).min(1)).max(6),
  questions: z.array(trimmedText(400).min(1)).max(5),
  improvedDescription: trimmedText(3600).min(10),
})

// Coaching Mode FASE 3 — hasil "Cek Kualitas": AI mengukur (Q1-Q4),
// status + pattern + pertanyaan + template rumpang dirangkai KODE.
export const ResumeCoachingStatusSchema = z.enum(['Kuat', 'Cukup', 'Perlu Perbaikan'])

export const ResumeCoachingBulletSchema = z.object({
  lineIndex: z.number().int().min(0),
  text: trimmedText(600),
  actionAda: z.boolean(),
  resultAda: z.boolean(),
  patternId: z.string().max(40).nullable(),
  pertanyaan: trimmedText(400).nullable(),
  template: trimmedText(1200).nullable(),
})

export const ResumeCoachingReviewSchema = z.object({
  schemaVersion: z.literal(1),
  statusKualitas: ResumeCoachingStatusSchema,
  qualitySummary: trimmedText(600).min(1),
  strengths: z.array(trimmedText(300).min(1)).max(5),
  bullets: z.array(ResumeCoachingBulletSchema).max(20),
})

export const OptimizeResumeSchema = z.object({
  resumeId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
  content: ResumeContentSchema,
  customInstruction: trimmedText(500).optional(),
  action: z.enum(['summary_and_skills', 'suggest_skills', 'review_description', 'tailor_experience', 'translate_description', 'improve_description']).default('summary_and_skills'),
  sectionType: ResumeDescriptionSectionSchema.optional(),
  itemId: z.string().min(1).max(80).optional(),
}).superRefine((value, context) => {
  if ((value.action === 'review_description' || value.action === 'translate_description' || value.action === 'improve_description') && (!value.sectionType || !value.itemId)) {
    context.addIssue({
      code: 'custom',
      message: 'Bagian dan item deskripsi wajib dipilih.',
      path: ['sectionType'],
    })
  }
  if (value.action === 'tailor_experience' && !value.itemId) {
    context.addIssue({
      code: 'custom',
      message: 'Item pengalaman wajib dipilih.',
      path: ['itemId'],
    })
  }
})

export type ResumeDescriptionSection = z.infer<typeof ResumeDescriptionSectionSchema>
export type ResumeDescriptionReview = z.infer<typeof ResumeDescriptionReviewSchema>
export type ResumeCoachingStatus = z.infer<typeof ResumeCoachingStatusSchema>
export type ResumeCoachingBullet = z.infer<typeof ResumeCoachingBulletSchema>
export type ResumeCoachingReview = z.infer<typeof ResumeCoachingReviewSchema>

/** Pesan validasi yang menyebut kolomnya, bukan pesan bawaan Zod yang ambigu. */
export function describeResumeValidationError(error: z.ZodError): { error: string; field: string } {
  const issue = error.issues[0]
  if (!issue) return { error: 'Data CV tidak valid.', field: '' }

  const path = issue.path.map(String)
  const field = path.join('.')
  const contentPath = path[0] === 'content' ? path.slice(1) : path
  const section = contentPath[0]
  const index = /^\d+$/.test(contentPath[1] ?? '') ? Number(contentPath[1]) + 1 : null
  const names: Record<string, string> = {
    title: 'Nama draft CV',
    templateKey: 'Template CV',
    editorStep: 'Tahapan editor',
    customInstruction: 'Instruksi khusus AI',
    content: 'Data CV',
    'dateFormat': 'Format tanggal',
    language: 'Bahasa CV',
    experienceFormat: 'Format pengalaman',
    organizationFormat: 'Format organisasi',
    projectFormat: 'Format proyek',
    'target.role': 'Target posisi yang dilamar',
    'target.careerLevel': 'Level karier',
    'target.jobDescription': 'Deskripsi lowongan',
    'personal.fullName': 'Nama lengkap',
    'personal.email': 'Email',
    'personal.phone': 'Nomor telepon',
    'personal.location': 'Lokasi domisili',
    'personal.linkedin': 'LinkedIn',
    'personal.github': 'GitHub',
    'personal.website': 'Portfolio / website',
    summary: 'Ringkasan profil',
    experiences: 'Daftar pengalaman',
    organizations: 'Daftar organisasi',
    projects: 'Daftar proyek',
    education: 'Daftar pendidikan',
    certifications: 'Daftar sertifikasi',
    skills: 'Daftar keahlian',
    languages: 'Daftar bahasa',
    links: 'Daftar tautan',
  }
  const sectionNames: Record<string, string> = {
    experiences: 'Pengalaman',
    organizations: 'Organisasi',
    projects: 'Proyek',
    education: 'Pendidikan',
    certifications: 'Sertifikasi',
  }
  const fieldNames: Record<string, string> = {
    role: 'Posisi', company: 'Perusahaan', location: 'Lokasi',
    name: 'Nama', institution: 'Institusi', field: 'Program studi',
    description: 'Deskripsi', organization: 'Nama organisasi',
    experienceType: 'Jenis pengalaman', startDate: 'Tanggal mulai',
    endDate: 'Tanggal selesai', degree: 'Jenjang',
    startYear: 'Tahun mulai', endYear: 'Tahun selesai',
    issuer: 'Penerbit', year: 'Tanggal terbit', link: 'Tautan',
  }
  const descriptionNames: Record<string, string> = {
    experiences: 'Deskripsi Pekerjaan',
    organizations: 'Deskripsi Organisasi',
    projects: 'Deskripsi Proyek',
    education: 'Keterangan Pendidikan',
  }
  const contentField = contentPath.join('.')
  const label = index !== null && sectionNames[section]
    ? `Kolom ${contentPath[2] === 'description' ? descriptionNames[section] : fieldNames[contentPath[2]] ?? 'Isian'} pada ${sectionNames[section]} ${index}`
    : index !== null && ['skills', 'languages', 'links'].includes(section)
      ? `${names[section]} nomor ${index}`
      : names[contentField] ?? `Kolom ${contentField || 'CV'}`

  if (issue.code === 'too_big' && issue.origin === 'string' && typeof issue.maximum === 'number') {
    const guidance = field === 'content.target.role'
      ? 'Isi nama posisi saja; uraian lowongan ditulis di kolom Deskripsi Pekerjaan.'
      : section === 'experiences' && contentPath[2] === 'company'
        ? 'Isi nama perusahaan saja; uraian tugas ditulis di kolom Deskripsi Pekerjaan.'
        : ''
    return { error: `${label} terlalu panjang (maksimal ${issue.maximum} karakter).${guidance ? ` ${guidance}` : ''}`, field }
  }
  if (issue.code === 'too_big' && issue.origin === 'array' && typeof issue.maximum === 'number') {
    return { error: `${label} terlalu banyak (maksimal ${issue.maximum} item).`, field }
  }
  if (issue.code === 'too_small' && issue.origin === 'string' && typeof issue.minimum === 'number') {
    return { error: `${label} terlalu pendek (minimal ${issue.minimum} karakter).`, field }
  }
  if (issue.code === 'invalid_type') {
    return { error: `${label} belum diisi atau formatnya tidak sesuai. Periksa kolom ini.`, field }
  }
  if (issue.code === 'invalid_value') {
    return { error: `${label} berisi pilihan yang tidak tersedia. Pilih salah satu opsi yang ada.`, field }
  }
  return { error: `${label}: ${issue.message}`, field }
}

