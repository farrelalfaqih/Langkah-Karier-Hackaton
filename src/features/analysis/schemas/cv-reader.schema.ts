import { z } from 'zod'

export const SectionTypeSchema = z.enum([
  'profile',
  'summary',
  'skills',
  'experience',
  'organization',
  'projects',
  'events',
  'education',
  'certifications',
  'awards',
  'languages',
  'publications',
  'volunteer',
  'interests',
  'other',
])

export const CvReaderEntrySchema = z.object({
  label: z
    .string()
    .min(1)
    .max(240),

  organization: z
    .string()
    .min(1)
    .max(240)
    .nullable(),

  dateRange: z
    .string()
    .min(1)
    .max(180)
    .nullable(),

  inferred: z.boolean(),

  order: z
    .number()
    .int()
    .min(1)
    .max(30),

  content: z
    .string()
    .min(1)
    .max(8_000),
})

export const CvReaderSectionSchema = z.object({
  originalTitle: z
    .string()
    .min(1)
    .max(180),

  inferred: z.boolean(),

  order: z
    .number()
    .int()
    .min(1)
    .max(40),

  sourcePages: z
    .array(
      z.number().int().min(1).max(100),
    )
    .max(20),

  semanticTypes: z
    .array(SectionTypeSchema)
    .min(1)
    .max(6),

  content: z
    .string()
    .min(1)
    .max(12_000),

  entries: z
    .array(CvReaderEntrySchema)
    .max(30)
    .default([]),
}).superRefine((value, context) => {
  const entryOrders = value.entries.map(
    (entry) => entry.order,
  )

  if (new Set(entryOrders).size !== entryOrders.length) {
    context.addIssue({
      code: 'custom',
      path: ['entries'],
      message: 'Setiap entri dalam section harus memiliki urutan unik.',
    })
  }
})

export const CvReaderWarningSchema = z.object({
  code: z.enum([
    'ambiguous_section_boundary',
    'partially_unreadable',
    'uncertain_heading',
    'other',
  ]),

  sectionOrder: z
    .number()
    .int()
    .min(1)
    .max(40)
    .nullable(),

  message: z
    .string()
    .min(1)
    .max(500),
})

export const CvReaderOutputSchema = z
  .object({
    schemaVersion: z.literal(3),

    candidate: z.object({
      name: z
        .string()
        .min(1)
        .max(240)
        .nullable(),

      headline: z
        .string()
        .min(1)
        .max(400)
        .nullable(),
    }),

    sections: z
      .array(CvReaderSectionSchema)
      .min(1)
      .max(40),

    warnings: z
      .array(CvReaderWarningSchema)
      .max(12),
  })
  .superRefine((value, context) => {
    const orders = value.sections.map(
      (section) => section.order,
    )

    if (
      new Set(orders).size !==
      orders.length
    ) {
      context.addIssue({
        code: 'custom',
        path: ['sections'],
        message:
          'Setiap section harus memiliki urutan yang unik.',
      })
    }
  })

export type CvReaderOutput = z.infer<
  typeof CvReaderOutputSchema
>

export const CvReaderOutputJsonSchema =
  z.toJSONSchema(
    CvReaderOutputSchema,
    { target: 'draft-7' },
  ) as Record<string, unknown>

export function cvReaderOutputToText(
  output: CvReaderOutput,
): string {
  const sections = [...output.sections]
    .sort((left, right) =>
      left.order - right.order,
    )
    .map((section) => {
      const entryContent = section.entries.length > 0
        ? [...section.entries]
            .sort((left, right) => left.order - right.order)
            .map((entry) => `
[ENTRY LABEL: ${entry.label}]
[ENTRY ORGANIZATION: ${entry.organization ?? 'Tidak tersedia'}]
[ENTRY DATE: ${entry.dateRange ?? 'Tidak tersedia'}]
[ENTRY INFERRED: ${entry.inferred ? 'yes' : 'no'}]
${entry.content.trim()}
`.trim())
            .join('\n\n')
        : ''
      // Simpan teks section lengkap juga: reader dapat menaruh paragraf
      // pembuka atau bullet tanpa entry yang tidak muncul di entries.
      const sectionContent = section.content.trim()
      const content = entryContent
        ? `${entryContent}\n\n[SECTION ORIGINAL CONTENT]\n${sectionContent}`
        : sectionContent

      return `
[SECTION: ${section.originalTitle}]
[SECTION TYPES: ${section.semanticTypes.join(', ')}]
[INFERRED: ${section.inferred ? 'yes' : 'no'}]
${content}
`.trim()
    })
    .join('\n\n')

  return `
[CANDIDATE NAME]
${output.candidate.name || '[Tidak terbaca]'}

[ORIGINAL HEADLINE]
${output.candidate.headline || '[Tidak tersedia]'}

${sections}
`.trim()
}
