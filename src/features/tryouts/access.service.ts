import 'server-only'

import { and, asc, desc, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { tryoutCreditUsages, tryoutExams, tryoutModuleAccess } from '@/db/schema/tryouts'
import { analysisCreditGrants, resumeAiEntitlements } from '@/db/schema/wallet'
import { activateScheduledResumeAiEntitlement } from '@/features/wallet/services/wallet.service'
import { getTryoutPricing } from './schema'

export type TryoutUnlockMethod = 'automatic' | 'credit' | 'langkah_go'
export type TryoutAccessErrorCode = 'MODULE_NOT_FOUND' | 'INSUFFICIENT_CREDITS' | 'LANGKAH_GO_REQUIRED' | 'ACCESS_METHOD_NOT_ALLOWED'

export class TryoutAccessError extends Error {
  constructor(public readonly code: TryoutAccessErrorCode, message: string) {
    super(message)
    this.name = 'TryoutAccessError'
  }
}

function activeAccess(now = new Date()) {
  return or(isNull(tryoutModuleAccess.accessExpiresAt), gt(tryoutModuleAccess.accessExpiresAt, now))
}

export async function getActiveLangkahGoExpiry(userId: string) {
  const now = new Date()
  await activateScheduledResumeAiEntitlement(userId, now)
  const [entitlement] = await db.select({ validUntil: resumeAiEntitlements.validUntil })
    .from(resumeAiEntitlements)
    .where(and(
      eq(resumeAiEntitlements.userId, userId),
      inArray(resumeAiEntitlements.status, ['active', 'exhausted']),
      lte(resumeAiEntitlements.validFrom, now),
      gt(resumeAiEntitlements.validUntil, now),
    ))
    .orderBy(desc(resumeAiEntitlements.validUntil))
    .limit(1)
  return entitlement?.validUntil ?? null
}

export type ActiveTryoutAccessInfo = {
  examId: string
  priceSource: string
  accessExpiresAt: Date | null
}

export async function listUnlockedTryoutIds(userId: string) {
  const rows = await db.select({ examId: tryoutModuleAccess.examId })
    .from(tryoutModuleAccess)
    .where(and(eq(tryoutModuleAccess.userId, userId), activeAccess()))
  return new Set(rows.map((row) => row.examId))
}

export async function listActiveTryoutAccessMap(userId: string): Promise<Map<string, ActiveTryoutAccessInfo>> {
  const rows = await db.select({
    examId: tryoutModuleAccess.examId,
    priceSource: tryoutModuleAccess.priceSource,
    accessExpiresAt: tryoutModuleAccess.accessExpiresAt,
  })
    .from(tryoutModuleAccess)
    .where(and(eq(tryoutModuleAccess.userId, userId), activeAccess()))
  return new Map(rows.map((row) => [row.examId, row]))
}

export async function getActiveTryoutAccess(userId: string, examId: string): Promise<ActiveTryoutAccessInfo | null> {
  const [row] = await db.select({
    examId: tryoutModuleAccess.examId,
    priceSource: tryoutModuleAccess.priceSource,
    accessExpiresAt: tryoutModuleAccess.accessExpiresAt,
  })
    .from(tryoutModuleAccess)
    .where(and(
      eq(tryoutModuleAccess.userId, userId),
      eq(tryoutModuleAccess.examId, examId),
      activeAccess(),
    ))
    .limit(1)
  return row ?? null
}

export async function hasTryoutAccess(userId: string, examId: string) {
  const [access] = await db.select({ id: tryoutModuleAccess.id })
    .from(tryoutModuleAccess)
    .where(and(
      eq(tryoutModuleAccess.userId, userId),
      eq(tryoutModuleAccess.examId, examId),
      activeAccess(),
    ))
    .limit(1)
  return Boolean(access)
}

export async function unlockTryoutModule(userId: string, slug: string, requestedMethod: TryoutUnlockMethod = 'automatic') {
  await activateScheduledResumeAiEntitlement(userId)
  return db.transaction(async (tx) => {
    const now = new Date()
    // Kunci akun selama transaksi agar dua klik paralel tidak dapat memotong kredit dua kali.
    const [account] = await tx.select({ id: users.id }).from(users)
      .where(eq(users.id, userId)).for('update').limit(1)
    if (!account) throw new TryoutAccessError('MODULE_NOT_FOUND', 'Akun tidak ditemukan.')

    const [exam] = await tx.select({
      id: tryoutExams.id,
      title: tryoutExams.title,
      accessType: tryoutExams.accessType,
      creditPrice: tryoutExams.creditPrice,
      discountCreditPrice: tryoutExams.discountCreditPrice,
      discountStartsAt: tryoutExams.discountStartsAt,
      discountEndsAt: tryoutExams.discountEndsAt,
      attemptLimit: tryoutExams.attemptLimit,
    })
      .from(tryoutExams)
      .where(and(eq(tryoutExams.slug, slug), eq(tryoutExams.status, 'published')))
      .limit(1)
    if (!exam) throw new TryoutAccessError('MODULE_NOT_FOUND', 'Modul tryout tidak ditemukan.')

    const [existing] = await tx.select().from(tryoutModuleAccess)
      .where(and(eq(tryoutModuleAccess.userId, userId), eq(tryoutModuleAccess.examId, exam.id)))
      .for('update')
      .limit(1)
    const existingIsPermanent = Boolean(existing && existing.accessExpiresAt === null)
    const existingIsActive = Boolean(existing && (existing.accessExpiresAt === null || existing.accessExpiresAt > now))
    if (existingIsPermanent || (existingIsActive && requestedMethod !== 'credit')) {
      return { examId: exam.id, title: exam.title, reused: true, accessMethod: existing?.priceSource ?? 'regular' }
    }

    const [langkahGo] = exam.accessType === 'premium'
      ? await tx.select({ validUntil: resumeAiEntitlements.validUntil })
        .from(resumeAiEntitlements)
        .where(and(
          eq(resumeAiEntitlements.userId, userId),
          inArray(resumeAiEntitlements.status, ['active', 'exhausted']),
          lte(resumeAiEntitlements.validFrom, now),
          gt(resumeAiEntitlements.validUntil, now),
        ))
        .orderBy(desc(resumeAiEntitlements.validUntil))
        .limit(1)
      : []

    if (requestedMethod === 'langkah_go' && exam.accessType !== 'premium') {
      throw new TryoutAccessError('ACCESS_METHOD_NOT_ALLOWED', 'Modul ini tidak termasuk dalam akses Langkah Go.')
    }
    const useLangkahGo = exam.accessType === 'premium'
      && requestedMethod !== 'credit'
      && Boolean(langkahGo)
    if (requestedMethod === 'langkah_go' && !langkahGo) {
      throw new TryoutAccessError('LANGKAH_GO_REQUIRED', 'Paket Langkah Go belum aktif atau masa aktifnya sudah berakhir.')
    }

    if (useLangkahGo && langkahGo) {
      if (existing) {
        await tx.update(tryoutModuleAccess).set({
          creditQuantity: 0,
          listCreditQuantity: exam.creditPrice,
          priceSource: 'langkah_go',
          accessExpiresAt: langkahGo.validUntil,
          attemptLimit: exam.attemptLimit,
        }).where(eq(tryoutModuleAccess.id, existing.id))
      } else {
        await tx.insert(tryoutModuleAccess).values({
          userId,
          examId: exam.id,
          creditQuantity: 0,
          listCreditQuantity: exam.creditPrice,
          priceSource: 'langkah_go',
          accessExpiresAt: langkahGo.validUntil,
          attemptLimit: exam.attemptLimit,
        })
      }
      return { examId: exam.id, title: exam.title, reused: false, accessMethod: 'langkah_go' as const }
    }

    const pricing = getTryoutPricing(exam, now)
    const cost = exam.accessType === 'free' ? 0 : pricing.effectiveCreditPrice
    const priceSource = cost === 0 ? 'free' : pricing.promotionActive ? 'promotion' : 'regular'
    if (cost === 0) {
      if (existing) {
        await tx.update(tryoutModuleAccess).set({
          creditQuantity: 0,
          listCreditQuantity: 0,
          priceSource,
          accessExpiresAt: null,
          attemptLimit: exam.attemptLimit,
        }).where(eq(tryoutModuleAccess.id, existing.id))
      } else {
        await tx.insert(tryoutModuleAccess).values({
          userId,
          examId: exam.id,
          creditQuantity: 0,
          listCreditQuantity: 0,
          priceSource,
          accessExpiresAt: null,
          attemptLimit: exam.attemptLimit,
        })
      }
      return { examId: exam.id, title: exam.title, reused: false, accessMethod: 'free' as const }
    }

    const grants = await tx.select().from(analysisCreditGrants).where(and(
      eq(analysisCreditGrants.userId, userId),
      eq(analysisCreditGrants.status, 'active'),
      or(isNull(analysisCreditGrants.expiresAt), gt(analysisCreditGrants.expiresAt, now)),
      sql`${analysisCreditGrants.quantity} > ${analysisCreditGrants.reservedQuantity} + ${analysisCreditGrants.consumedQuantity}`,
    )).orderBy(sql`${analysisCreditGrants.expiresAt} ASC NULLS LAST`, asc(analysisCreditGrants.createdAt)).for('update')

    const available = grants.reduce((sum, grant) => sum + grant.quantity - grant.reservedQuantity - grant.consumedQuantity, 0)
    if (available < cost) {
      throw new TryoutAccessError('INSUFFICIENT_CREDITS', `Diperlukan ${cost} Kredit untuk membuka modul ini.`)
    }

    const access = existing
      ? (await tx.update(tryoutModuleAccess).set({
          creditQuantity: cost,
          listCreditQuantity: pricing.listCreditPrice,
          priceSource,
          accessExpiresAt: null,
          attemptLimit: exam.attemptLimit,
        }).where(eq(tryoutModuleAccess.id, existing.id)).returning({ id: tryoutModuleAccess.id }))[0]!
      : (await tx.insert(tryoutModuleAccess).values({
          userId,
          examId: exam.id,
          creditQuantity: cost,
          listCreditQuantity: pricing.listCreditPrice,
          priceSource,
          accessExpiresAt: null,
          attemptLimit: exam.attemptLimit,
        }).returning({ id: tryoutModuleAccess.id }))[0]!

    let remaining = cost
    for (const grant of grants) {
      if (remaining === 0) break
      const grantAvailable = grant.quantity - grant.reservedQuantity - grant.consumedQuantity
      const quantity = Math.min(remaining, grantAvailable)
      if (quantity <= 0) continue
      const consumedQuantity = grant.consumedQuantity + quantity
      await tx.insert(tryoutCreditUsages).values({ accessId: access.id, creditGrantId: grant.id, quantity })
      await tx.update(analysisCreditGrants).set({
        consumedQuantity,
        status: consumedQuantity + grant.reservedQuantity >= grant.quantity ? 'exhausted' : 'active',
        updatedAt: now,
      }).where(eq(analysisCreditGrants.id, grant.id))
      remaining -= quantity
    }

    return { examId: exam.id, title: exam.title, reused: false, accessMethod: 'credit' as const }
  })
}
