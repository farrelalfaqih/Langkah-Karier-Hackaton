import { z } from 'zod'
import { V52CareerLevelSchema as CareerLevelSchema } from './analysis-v5-2.schema'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

export const AnalysisInputSchema = z.object({
  cvFile: z
    .instanceof(File, { message: 'CV wajib diunggah' })
    .refine((f) => f.size <= MAX_FILE_SIZE, 'Ukuran file maksimal 5 MB')
    .refine((f) => f.type === 'application/pdf', 'File harus berformat PDF'),
  targetRole: z
    .string()
    .min(2, 'Posisi target minimal 2 karakter')
    .max(100, 'Posisi target maksimal 100 karakter'),
  careerLevel: CareerLevelSchema,
  jobDescription: z
    .string()
    .max(3000, 'Deskripsi pekerjaan maksimal 3000 karakter')
    .optional(),
})

export type AnalysisInput = z.infer<typeof AnalysisInputSchema>

// FormData-safe schema (File is available server-side via Web API)
export const AnalysisFormDataSchema = z.object({
  targetRole: z
    .string()
    .min(2, 'Posisi target minimal 2 karakter')
    .max(100, 'Posisi target maksimal 100 karakter'),
  careerLevel: CareerLevelSchema,
  jobDescription: z
    .string()
    .max(3000, 'Deskripsi pekerjaan maksimal 3000 karakter')
    .optional(),
})

export type AnalysisFormData = z.infer<typeof AnalysisFormDataSchema>
