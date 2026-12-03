import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { sourcePartSchema, type JobEvent } from '../contracts/ingest-v2'

export class JobApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

const tokenSchema = z.string().min(32).max(512).regex(/^[\x21-\x7e]+$/)
const sourceSchema = z.strictObject({
  provider: sourcePartSchema, namespace: sourcePartSchema,
  allowedHosts: z.array(z.string().min(1).max(253).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/)).min(1).max(20),
  allowClosed: z.boolean().default(false),
})
export interface JobIngestConfig {
  producerId: string; tokens: string[]; ttlDays: number; sources: z.infer<typeof sourceSchema>[]
}

export function loadJobIngestConfig(env: Readonly<Record<string, string | undefined>> = process.env): JobIngestConfig {
  if (env.JOBS_INGEST_ENABLED !== 'true') throw new JobApiError(503, 'INGEST_DISABLED', 'Sinkronisasi lowongan belum diaktifkan.')
  try {
    const tokens = [tokenSchema.parse(env.JOBS_INGEST_TOKEN)]
    if (env.JOBS_INGEST_PREVIOUS_TOKEN) tokens.push(tokenSchema.parse(env.JOBS_INGEST_PREVIOUS_TOKEN))
    const producerId = sourcePartSchema.parse(env.JOBS_INGEST_PRODUCER_ID)
    const ttlDays = z.coerce.number().int().min(1).max(90).parse(env.JOBS_FRESHNESS_TTL_DAYS ?? '14')
    const sources = z.array(sourceSchema).min(1).max(100).parse(JSON.parse(env.JOBS_INGEST_SOURCES ?? ''))
    if (new Set(sources.map(s => `${s.provider}:${s.namespace}`)).size !== sources.length) throw new Error('duplicate scope')
    return { producerId, tokens, ttlDays, sources }
  } catch {
    throw new JobApiError(503, 'INGEST_CONFIGURATION', 'Konfigurasi integrasi lowongan belum lengkap atau tidak valid.')
  }
}

export function authenticateJobProducer(request: Request, config: JobIngestConfig) {
  const supplied = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  // Fixed-size hashes avoid length leaks; evaluate all active rotation tokens.
  const candidate = createHash('sha256').update((supplied ?? '').slice(0, 1024)).digest()
  let matches = false
  for (const token of config.tokens) {
    const equal = timingSafeEqual(candidate, createHash('sha256').update(token).digest())
    matches = equal || matches
  }
  if (!supplied || supplied.length > 512 || !matches) throw new JobApiError(401, 'INGEST_UNAUTHORIZED', 'Token crawler tidak valid.')
}

export function findSourceScope(config: JobIngestConfig, provider: string, namespace: string) {
  const scope = config.sources.find(s => s.provider === provider && s.namespace === namespace)
  if (!scope) throw new JobApiError(403, 'SOURCE_FORBIDDEN', 'Sumber lowongan tidak diizinkan.')
  return scope
}

export function validateEventScope(event: JobEvent, config: JobIngestConfig, now: number) {
  const scope = findSourceScope(config, event.provider, event.namespace)
  if (Date.parse(event.lastVerifiedAt) > now + 300_000 || Date.parse(event.occurredAt) > now + 300_000) {
    throw new JobApiError(400, 'FUTURE_VERIFICATION', 'Waktu verifikasi atau event berada terlalu jauh di masa depan.')
  }
  if (event.type === 'job.closed' && !scope.allowClosed) throw new JobApiError(403, 'CLOSURE_FORBIDDEN', 'Penutupan dari sumber ini belum diizinkan.')
  const urls = event.type === 'job.upsert' ? [event.payload.sourceUrl, event.payload.applyUrl] : [event.closureEvidence.sourceUrl]
  if (urls.some(value => !scope.allowedHosts.includes(new URL(value).hostname.toLowerCase()))) {
    throw new JobApiError(403, 'SOURCE_URL_FORBIDDEN', 'Host URL lowongan tidak diizinkan.')
  }
}
