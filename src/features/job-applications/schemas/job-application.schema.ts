import { z } from 'zod'

export const applicationStages = [
  'saved',
  'applied',
  'screening',
  'assessment',
  'interview',
  'offer',
] as const

export const applicationOutcomes = [
  'active',
  'ghosted',
  'rejected',
  'accepted',
  'withdrawn',
] as const

export const applicationStageSchema = z.enum(applicationStages)
export const applicationOutcomeSchema = z.enum(applicationOutcomes)

const nullableText = (maximum: number) =>
  z.string().trim().max(maximum).nullable().optional()

const nullableDateTime = z
  .string()
  .datetime({ offset: true })
  .nullable()
  .optional()

const jobApplicationFields = {
  resumeDocumentId: z.string().uuid().nullable().optional(),

  companyName: z
    .string()
    .trim()
    .min(2)
    .max(160),

  roleTitle: z
    .string()
    .trim()
    .min(2)
    .max(160),

  roleDescription: nullableText(5000),

  jobUrl: z
    .string()
    .url()
    .max(2000)
    .nullable()
    .optional(),

  source: nullableText(100),

  appliedAt: nullableDateTime,

  stage: applicationStageSchema,

  outcome: applicationOutcomeSchema,

  notes: nullableText(5000),
}

const jobApplicationSchema = z.object(
  jobApplicationFields,
)

export const createJobApplicationSchema =
  jobApplicationSchema.extend({
    stage: applicationStageSchema.default('saved'),
    outcome: applicationOutcomeSchema.default('active'),
  })

export const updateJobApplicationSchema =
  jobApplicationSchema.partial()

export type CreateJobApplicationInput =
  z.infer<typeof createJobApplicationSchema>

export type UpdateJobApplicationInput =
  z.infer<typeof updateJobApplicationSchema>

export type ApplicationStage =
  (typeof applicationStages)[number]

export type ApplicationOutcome =
  (typeof applicationOutcomes)[number]
