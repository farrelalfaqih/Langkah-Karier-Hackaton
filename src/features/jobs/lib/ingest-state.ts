import { createHash } from 'node:crypto'
import type { JobEvent, IngestOutcome } from '../contracts/ingest-v2'
import { JobApiError } from './ingest-config'

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}
export function eventHash(event: JobEvent) { return createHash('sha256').update(canonical(event)).digest('hex') }
export function stateHash(event: JobEvent) {
  const { eventId: _eventId, occurredAt: _occurredAt, ...state } = event
  return createHash('sha256').update(canonical(state)).digest('hex')
}
export interface StoredJobIdentity { producerId: string; revision: number; stateHash: string; lastVerifiedAt: Date }
export function classifyJobEvent(event: JobEvent, producerId: string, stored?: StoredJobIdentity): IngestOutcome {
  if (!stored) return 'applied'
  if (stored.producerId !== producerId) throw new JobApiError(403, 'SOURCE_OWNER_CONFLICT', 'Sumber ini dimiliki producer lain; diperlukan handoff administrator.')
  if (event.revision < stored.revision) return 'stale'
  if (event.revision === stored.revision) {
    if (stored.stateHash === stateHash(event)) return 'duplicate'
    throw new JobApiError(409, 'REVISION_CONFLICT', 'Revision yang sama memiliki isi berbeda.')
  }
  if (Date.parse(event.lastVerifiedAt) < stored.lastVerifiedAt.getTime()) {
    throw new JobApiError(409, 'VERIFICATION_REGRESSION', 'Pembaruan tidak boleh memundurkan waktu verifikasi.')
  }
  return 'applied'
}
export function jobExpiresAt(event: JobEvent, ttlDays: number) {
  const ttl = Date.parse(event.lastVerifiedAt) + ttlDays * 86_400_000
  const deadline = event.type === 'job.upsert' && event.payload.sourceExpiresAt ? Date.parse(event.payload.sourceExpiresAt) : Infinity
  return new Date(Math.min(ttl, deadline))
}
