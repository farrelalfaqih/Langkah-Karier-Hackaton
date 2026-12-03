import { z } from 'zod'
import { ingestBatchSchema, INGEST_MAX_BYTES, sourcePartSchema, jobKeyFor, type IngestBatch, type IngestReceipt } from '../contracts/ingest-v2'
import { authenticateJobProducer, findSourceScope, loadJobIngestConfig, validateEventScope, JobApiError, type JobIngestConfig } from '../lib/ingest-config'

const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Authorization' }
interface Dependencies {
  env?: () => Readonly<Record<string, string | undefined>>
  now?: () => number
  applyBatch: (batch: IngestBatch, config: JobIngestConfig) => Promise<IngestReceipt[]>
  readState: (input: { provider: string; namespace: string; cursor?: string; limit: number }, producerId: string) => Promise<unknown>
}

async function readLimitedJson(request: Request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
    throw new JobApiError(415, 'CONTENT_TYPE', 'Gunakan application/json.')
  }
  if (request.headers.has('content-encoding') && request.headers.get('content-encoding') !== 'identity') {
    throw new JobApiError(415, 'CONTENT_ENCODING', 'Kirim JSON tanpa kompresi.')
  }
  const length = request.headers.get('content-length')
  if (length && (!/^\d+$/.test(length) || Number(length) > INGEST_MAX_BYTES)) throw new JobApiError(413, 'BODY_TOO_LARGE', 'Batch melebihi batas 1 MiB.')
  if (!request.body) throw new JobApiError(400, 'INVALID_JSON', 'Body JSON diperlukan.')
  const reader = request.body.getReader()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const read = async () => {
      let total = 0
      const chunks: Uint8Array[] = []
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > INGEST_MAX_BYTES) throw new JobApiError(413, 'BODY_TOO_LARGE', 'Batch melebihi batas 1 MiB.')
        chunks.push(value)
      }
      const bytes = Buffer.concat(chunks, total)
      try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
      catch { throw new JobApiError(400, 'INVALID_JSON', 'Body harus berupa JSON UTF-8 yang valid.') }
    }
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new JobApiError(408, 'BODY_TIMEOUT', 'Pengiriman body melewati batas waktu.')), 10_000)
    })
    return await Promise.race([read(), timeout])
  } finally {
    clearTimeout(timer)
    void reader.cancel().catch(() => {})
  }
}

const stateQuerySchema = z.strictObject({
  provider: sourcePartSchema, namespace: sourcePartSchema,
  cursor: z.string().max(1200).optional(), limit: z.coerce.number().int().min(1).max(100).default(100),
})

export function createJobIngestHandlers(deps: Dependencies) {
  // Best-effort per-process limits; production proxy must also limit connections/body/rate.
  const usage = new Map<string, { start: number; count: number }>()
  const authorize = (request: Request, operation: 'ingest' | 'state') => {
    const config = loadJobIngestConfig(deps.env?.() ?? process.env)
    authenticateJobProducer(request, config)
    const now = (deps.now ?? Date.now)()
    const key = `${operation}:${config.producerId}`
    let current = usage.get(key)
    if (!current || now - current.start >= 60_000) {
      if (usage.size >= 200) usage.delete(usage.keys().next().value!)
      current = { start: now, count: 0 }; usage.set(key, current)
    }
    if (current.count >= 30) throw new JobApiError(429, 'INGEST_RATE_LIMIT', 'Terlalu banyak request. Coba lagi setelah satu menit.')
    current.count++
    return { config, now }
  }
  const failure = (error: unknown): Response => {
    if (error instanceof JobApiError) return Response.json({ error: error.message, code: error.code }, {
      status: error.status, headers: { ...headers, ...(error.status === 429 ? { 'Retry-After': '60' } : {}) },
    })
    console.error('[jobs.ingest] Database/transport operation failed; no ACK committed.')
    return Response.json({ error: 'Sinkronisasi belum berhasil. Coba lagi dengan event yang sama.', code: 'INGEST_UNAVAILABLE' }, { status: 503, headers: { ...headers, 'Retry-After': '10' } })
  }
  return {
    async POST(request: Request) {
      try {
        if (request.method !== 'POST') throw new JobApiError(405, 'METHOD_NOT_ALLOWED', 'Gunakan POST.')
        const { config, now } = authorize(request, 'ingest')
        const parsed = ingestBatchSchema.safeParse(await readLimitedJson(request))
        if (!parsed.success) return Response.json({ code: 'INVALID_BATCH', error: 'Batch tidak sesuai kontrak v2.',
          fields: parsed.error.issues.slice(0, 20).map(issue => ({ path: issue.path.join('.'), code: issue.code })) }, { status: 400, headers })
        parsed.data.events.forEach(event => validateEventScope(event, config, now))
        const results = await deps.applyBatch(parsed.data, config)
        const expected = new Set(parsed.data.events.map(event => event.eventId))
        if (results.length !== expected.size || results.some(result => !expected.delete(result.eventId) || !['applied', 'duplicate', 'stale'].includes(result.outcome))) {
          throw new Error('Incomplete committed receipt')
        }
        console.info('[jobs.ingest] Batch committed.', { batchId: parsed.data.batchId, events: results.length,
          applied: results.filter(r => r.outcome === 'applied').length, duplicate: results.filter(r => r.outcome === 'duplicate').length,
          stale: results.filter(r => r.outcome === 'stale').length })
        return Response.json({ schemaVersion: 2, batchId: parsed.data.batchId, committed: true, results }, { headers })
      } catch (error) { return failure(error) }
    },
    async GET_STATE(request: Request) {
      try {
        if (request.method !== 'GET') throw new JobApiError(405, 'METHOD_NOT_ALLOWED', 'Gunakan GET.')
        const { config } = authorize(request, 'state')
        const parsed = stateQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
        if (!parsed.success) throw new JobApiError(400, 'INVALID_STATE_QUERY', 'Parameter state tidak valid.')
        findSourceScope(config, parsed.data.provider, parsed.data.namespace)
        if (parsed.data.cursor && !parsed.data.cursor.startsWith(jobKeyFor(parsed.data.provider, parsed.data.namespace, ''))) {
          throw new JobApiError(400, 'INVALID_STATE_CURSOR', 'Cursor harus berasal dari namespace yang diminta.')
        }
        const state = await deps.readState(parsed.data, config.producerId)
        return Response.json({ schemaVersion: 2, producerId: config.producerId, provider: parsed.data.provider, namespace: parsed.data.namespace,
          recoveryRequiresPausedWriters: true, ...state as Record<string, unknown> }, { headers })
      } catch (error) { return failure(error) }
    },
  }
}
