import { z } from 'zod'

export const TODO_SOURCES = ['manual', 'analysis', 'resume', 'tryout', 'application', 'learning'] as const
export type TodoSource = (typeof TODO_SOURCES)[number]

export const TODO_KINDS = [
  'manual',
  'onboarding',
  'import_analysis',
  'analysis_checklist',
  'fix_cv_bullet',
  'complete_cv',
  'tryout_weekly',
  'review_tryout',
  'follow_up',
  'learning_continue',
  'user_feature_target',
] as const
export type TodoKind = (typeof TODO_KINDS)[number]

export const TODO_STATUSES = ['open', 'done', 'stale'] as const
export type TodoStatus = (typeof TODO_STATUSES)[number]

export const ACTIVITY_SOURCES = [
  'tryout',
  'analysis',
  'resume',
  'application',
  'review',
  'learning',
  'legacy_todo',
] as const
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number]

export const FEATURE_TARGET_ACTIONS = [
  'learning_course',
  'learning_browse',
  'tryout_exam',
  'tryout_practice',
  'tryout_review',
  'analysis_new',
  'analysis_import',
  'resume_edit',
  'resume_new',
  'application_add',
  'application_browse',
] as const
export type FeatureTargetAction = (typeof FEATURE_TARGET_ACTIONS)[number]

export const CreateFeatureTargetSchema = z.object({
  mode: z.literal('feature'),
  action: z.enum(FEATURE_TARGET_ACTIONS),
  targetId: z.string().uuid('Target fitur tidak valid.').optional().nullable(),
  priority: z.boolean().optional().default(false),
})

export const CreateManualTodoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Tugas minimal 2 karakter.')
    .max(200, 'Tugas maksimal 200 karakter.'),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid.')
    .optional()
    .nullable()
    .transform((value) => (value === '' ? null : value)),
  priority: z.boolean().optional().default(false),
})

export const UpdateTodoSchema = z.object({
  done: z.boolean().optional(),
  title: z
    .string()
    .trim()
    .min(2, 'Tugas minimal 2 karakter.')
    .max(200, 'Tugas maksimal 200 karakter.')
    .optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid.')
    .nullish()
    .transform((value) => (value === '' ? null : value)),
  priority: z.boolean().optional(),
}).refine(
  (value) => value.done !== undefined || value.title !== undefined || value.dueDate !== undefined || value.priority !== undefined,
  { message: 'Tidak ada perubahan yang dikirim.' },
)

export type TodoItem = {
  id: string
  title: string
  source: TodoSource
  kind: TodoKind
  status: TodoStatus
  href: string | null
  dueAt: string | null
  priority: boolean
  skippedUntil: string | null
  meta: Record<string, unknown> | null
  doneAt: string | null
  createdAt: string
}

export type FocusFeatureCatalog = {
  courses: Array<{
    id: string
    slug: string
    title: string
    enrolled: boolean
    status: 'active' | 'completed' | 'available'
    doneCount: number
    totalCount: number
  }>
  tryouts: Array<{
    id: string
    slug: string
    title: string
    accessible: boolean
    hasCompleted: boolean
  }>
  resumes: Array<{
    id: string
    title: string
  }>
  latestAnalysis: {
    id: string
    targetRole: string
  } | null
  latestReviewAttempt: {
    attemptId: string
    examTitle: string
  } | null
}
