import { z } from 'zod'

export const INGEST_MAX_BYTES = 1024 * 1024
export const INGEST_MAX_EVENTS = 100
export const sourcePartSchema = z.string().min(1).max(160).regex(/^[a-z0-9][a-z0-9._-]*$/)
const externalIdSchema = z.string().min(1).max(240).regex(/^[^\s\u0000-\u001f\u007f]+$/)
const timestampSchema = z.iso.datetime()
const plainText = (max: number) => z.string().trim().min(1).max(max).refine(value => !value.includes('\0'))
export const jobUrlSchema = z.string().max(2048).url().refine(value => {
  const url = new URL(value)
  return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash
}, 'URL harus HTTPS tanpa credential, port khusus, atau fragment.')

export const employmentTypeSchema = z.enum(['full_time', 'part_time', 'contract', 'internship', 'temporary', 'unknown'])
export const workModeSchema = z.enum(['onsite', 'hybrid', 'remote', 'unknown'])
export const careerLevelSchema = z.enum(['internship', 'fresh_graduate', 'junior', 'mid', 'senior', 'unknown'])

export const jobPayloadSchema = z.strictObject({
  title: plainText(200), company: plainText(200),
  descriptionText: plainText(20_000).refine(value => !/<\/?[a-z][^>]*>/i.test(value), 'Kirim deskripsi teks biasa, bukan HTML.'),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  city: plainText(160).nullable(), locationText: plainText(300),
  employmentType: employmentTypeSchema, workMode: workModeSchema, careerLevel: careerLevelSchema,
  salary: z.strictObject({
    currency: z.string().regex(/^[A-Z]{3}$/),
    min: z.number().finite().nonnegative().nullable(), max: z.number().finite().nonnegative().nullable(),
    period: z.enum(['hour', 'day', 'week', 'month', 'year']),
  }).refine(value => value.min !== null || value.max !== null)
    .refine(value => value.min === null || value.max === null || value.min <= value.max).nullable(),
  skills: z.array(plainText(100)).max(60),
  publishedAt: timestampSchema.nullable(), sourceExpiresAt: timestampSchema.nullable(),
  sourceUrl: jobUrlSchema, applyUrl: jobUrlSchema,
})

export function jobKeyFor(provider: string, namespace: string, externalId: string) {
  return [provider, namespace, externalId].map(value => encodeURIComponent(value)).join(':')
}

const envelope = {
  eventId: z.uuid().transform(value => value.toLowerCase()),
  jobKey: z.string().min(1).max(1200),
  provider: sourcePartSchema, namespace: sourcePartSchema, externalId: externalIdSchema,
  revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  occurredAt: timestampSchema, lastVerifiedAt: timestampSchema,
}
export const jobEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...envelope, type: z.literal('job.upsert'), payload: jobPayloadSchema }),
  z.strictObject({ ...envelope, type: z.literal('job.closed'), payload: z.null(),
    closureEvidence: z.strictObject({ kind: z.literal('explicit_source_closed'), sourceUrl: jobUrlSchema, verifiedAt: timestampSchema }),
  }),
]).superRefine((event, ctx) => {
  if (event.jobKey !== jobKeyFor(event.provider, event.namespace, event.externalId)) {
    ctx.addIssue({ code: 'custom', path: ['jobKey'], message: 'Identitas tidak cocok.' })
  }
  if (Date.parse(event.lastVerifiedAt) > Date.parse(event.occurredAt) + 300_000) {
    ctx.addIssue({ code: 'custom', path: ['lastVerifiedAt'], message: 'Waktu verifikasi tidak konsisten.' })
  }
  if (event.type === 'job.closed' && Date.parse(event.closureEvidence.verifiedAt) !== Date.parse(event.lastVerifiedAt)) {
    ctx.addIssue({ code: 'custom', path: ['closureEvidence', 'verifiedAt'], message: 'Waktu bukti tidak konsisten.' })
  }
})

export const ingestBatchSchema = z.strictObject({
  schemaVersion: z.literal(2), batchId: z.uuid().transform(value => value.toLowerCase()),
  events: z.array(jobEventSchema).min(1).max(INGEST_MAX_EVENTS),
}).superRefine((batch, ctx) => {
  const ids = new Set<string>(), keys = new Set<string>()
  batch.events.forEach((event, index) => {
    if (ids.has(event.eventId) || keys.has(event.jobKey)) {
      ctx.addIssue({ code: 'custom', path: ['events', index], message: 'Identitas berulang dalam batch.' })
    }
    ids.add(event.eventId); keys.add(event.jobKey)
  })
})

export type JobPayload = z.infer<typeof jobPayloadSchema>
export type JobEvent = z.infer<typeof jobEventSchema>
export type IngestBatch = z.infer<typeof ingestBatchSchema>
export type IngestOutcome = 'applied' | 'duplicate' | 'stale'
export interface IngestReceipt { eventId: string; outcome: IngestOutcome }

// Portable input schema for the crawler. Authorization and cross-field/revision
// invariants are enforced by the receiver in addition to this JSON Schema.
export const jobIngestV2JsonSchema = z.toJSONSchema(ingestBatchSchema, { target: 'draft-7', io: 'input' })
