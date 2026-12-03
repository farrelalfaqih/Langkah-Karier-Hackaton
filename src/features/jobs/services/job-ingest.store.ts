import { randomUUID } from 'node:crypto'
import { and, asc, eq, gt, sql } from 'drizzle-orm'
import type { db as productionDb } from '@/db'
import { jobs, jobSources, jobSourceIdentityState, jobIngestReceipts, jobIngestNamespaces } from '@/db/schema/jobs'
import type { IngestBatch, IngestReceipt } from '../contracts/ingest-v2'
import { JobApiError, type JobIngestConfig } from '../lib/ingest-config'
import { classifyJobEvent, eventHash, stateHash, jobExpiresAt } from '../lib/ingest-state'

export type JobDatabase = Pick<typeof productionDb, 'transaction' | 'select'>

export function createJobIngestStore(database: JobDatabase) {
  return {
    async applyBatch(batch: IngestBatch, config: JobIngestConfig): Promise<IngestReceipt[]> {
      return database.transaction(async tx => {
        await tx.execute(sql`SET LOCAL lock_timeout = '5s'`)
        await tx.execute(sql`SET LOCAL statement_timeout = '20s'`)
        // MVP: serialize all ingest transactions across processes, including new identities/receipts.
        // Reads remain available. A single lock also avoids mixed event-ID/job-key deadlocks.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(127999, 2)`)
        const results: IngestReceipt[] = []
        for (const event of batch.events) {
          const sourceWhere = and(eq(jobIngestNamespaces.provider, event.provider), eq(jobIngestNamespaces.namespace, event.namespace))
          await tx.insert(jobIngestNamespaces).values({ provider: event.provider, namespace: event.namespace, producerId: config.producerId })
            .onConflictDoNothing({ target: [jobIngestNamespaces.provider, jobIngestNamespaces.namespace] })
          const [owner] = await tx.select().from(jobIngestNamespaces).where(sourceWhere)
          if (owner.producerId !== config.producerId) throw new JobApiError(403, 'SOURCE_OWNER_CONFLICT', 'Namespace dimiliki producer lain; diperlukan handoff administrator.')

          const hash = eventHash(event)
          const [receipt] = await tx.select().from(jobIngestReceipts).where(and(eq(jobIngestReceipts.producerId, config.producerId), eq(jobIngestReceipts.eventId, event.eventId)))
          if (receipt) {
            if (receipt.eventHash !== hash) throw new JobApiError(409, 'EVENT_ID_CONFLICT', 'Event ID yang sama memiliki isi berbeda.')
            results.push({ eventId: event.eventId, outcome: 'duplicate' })
            continue
          }
          const [stored] = await tx.select().from(jobSourceIdentityState).where(eq(jobSourceIdentityState.jobKey, event.jobKey))
          const outcome = classifyJobEvent(event, config.producerId, stored)
          if (outcome === 'applied') {
            const now = new Date()
            const verifiedAt = new Date(event.lastVerifiedAt)
            const status = event.type === 'job.closed' ? 'closed' : 'active'
            let jobId = stored?.jobId ?? null
            if (event.type === 'job.upsert') {
              jobId ??= randomUUID()
              const p = event.payload
              const values = { title: p.title, company: p.company, countryCode: p.countryCode, city: p.city,
                employmentType: p.employmentType, workMode: p.workMode, careerLevel: p.careerLevel, payload: p, updatedAt: now }
              await tx.insert(jobs).values({ id: jobId, ...values }).onConflictDoUpdate({ target: jobs.id, set: values })
              const sourceValues = { jobId, provider: event.provider, namespace: event.namespace, externalId: event.externalId,
                status, revision: event.revision, lastVerifiedAt: verifiedAt,
                sourceExpiresAt: p.sourceExpiresAt ? new Date(p.sourceExpiresAt) : null,
                expiresAt: jobExpiresAt(event, config.ttlDays), policyVersion: `freshness-v1-${config.ttlDays}d`, updatedAt: now }
              await tx.insert(jobSources).values({ jobKey: event.jobKey, ...sourceValues })
                .onConflictDoUpdate({ target: jobSources.jobKey, set: sourceValues })
            } else {
              await tx.update(jobSources).set({ status, revision: event.revision, lastVerifiedAt: verifiedAt, updatedAt: now })
                .where(eq(jobSources.jobKey, event.jobKey))
            }
            const identityValues = { provider: event.provider, namespace: event.namespace, externalId: event.externalId,
              producerId: config.producerId, revision: event.revision, stateHash: stateHash(event), status, lastVerifiedAt: verifiedAt, jobId, updatedAt: now }
            await tx.insert(jobSourceIdentityState).values({ jobKey: event.jobKey, ...identityValues })
              .onConflictDoUpdate({ target: jobSourceIdentityState.jobKey, set: identityValues })
          }
          await tx.insert(jobIngestReceipts).values({ producerId: config.producerId, eventId: event.eventId, jobKey: event.jobKey, eventHash: hash, outcome })
          results.push({ eventId: event.eventId, outcome })
        }
        return results
      })
    },

    async readState(input: { provider: string; namespace: string; cursor?: string; limit: number }, producerId: string) {
      const [owner] = await database.select().from(jobIngestNamespaces).where(and(eq(jobIngestNamespaces.provider, input.provider), eq(jobIngestNamespaces.namespace, input.namespace)))
      if (owner && owner.producerId !== producerId) throw new JobApiError(403, 'SOURCE_OWNER_CONFLICT', 'Namespace dimiliki producer lain.')
      const rows = await database.select({ jobKey: jobSourceIdentityState.jobKey, externalId: jobSourceIdentityState.externalId,
        revision: jobSourceIdentityState.revision, status: jobSourceIdentityState.status, lastVerifiedAt: jobSourceIdentityState.lastVerifiedAt })
        .from(jobSourceIdentityState).where(and(eq(jobSourceIdentityState.provider, input.provider), eq(jobSourceIdentityState.namespace, input.namespace),
          eq(jobSourceIdentityState.producerId, producerId), input.cursor ? gt(jobSourceIdentityState.jobKey, input.cursor) : undefined))
        .orderBy(asc(jobSourceIdentityState.jobKey)).limit(input.limit + 1)
      const items = rows.slice(0, input.limit)
      return { items, nextCursor: rows.length > input.limit ? items.at(-1)!.jobKey : null }
    },
  }
}
