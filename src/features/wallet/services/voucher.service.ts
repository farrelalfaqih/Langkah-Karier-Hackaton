import { createHash, randomBytes, randomUUID } from 'crypto'

import { and, desc, eq, gt, inArray, lte, sql } from 'drizzle-orm'

import { db } from '@/db'
import {
  analysisCreditGrants,
  analysisCreditVoucherRedemptions,
  analysisCreditVouchers,
  resumeAiEntitlements,
} from '@/db/schema/wallet'
import {
  getAnalysisCreditValidityDays,
  getResumeAiHourlyAttemptLimit,
  getResumeAiPassDailyLimit,
} from '@/features/wallet/lib/config'
import { getDefaultGoPlan, getGoPlan, getGoPlanByDays, type GoPlanCode } from '@/features/wallet/lib/go-plans'
import { resolveNextSubscriptionPeriod } from '@/features/wallet/lib/wallet.logic'
import { BillingError } from './wallet.errors'

export function normalizeVoucherCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function generateVoucherCode() {
  const raw = randomBytes(8).toString('hex').toUpperCase()
  return `LK-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
}

function hashVoucherCode(code: string) {
  return createHash('sha256').update(normalizeVoucherCode(code)).digest('hex')
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

export async function createAnalysisCreditVoucher(input: {
  name: string
  code?: string
  rewardType: 'credit' | 'langkah_go'
  goPlanCode?: GoPlanCode
  creditQuantity?: number
  maxRedemptions: number
  startsAt?: Date
  expiresAt?: Date | null
  creditExpiresInDays?: number | null
  createdBy: string
  internalNotes?: string | null
}) {
  const code = input.code ? normalizeVoucherCode(input.code) : generateVoucherCode()
  if (code.length < 6) {
    throw new BillingError('VOUCHER_CODE_INVALID', 'Kode voucher minimal 6 huruf atau angka. Kosongkan kolom untuk membuat kode otomatis.')
  }
  const defaultPlan = getDefaultGoPlan()
  let creditQuantity = input.creditQuantity ?? 0
  let subscriptionDays: number | null = null

  if (input.rewardType === 'langkah_go') {
    const plan = input.goPlanCode ? getGoPlan(input.goPlanCode) : defaultPlan
    if (!plan) {
      throw new BillingError('PRODUCT_NOT_FOUND', `Paket Langkah Go '${input.goPlanCode}' tidak ditemukan.`)
    }
    creditQuantity = plan.bonusCredits
    subscriptionDays = plan.days
  }

  if (creditQuantity < 1) throw new Error('Jumlah Kredit voucher minimal 1.')
  const [voucher] = await db.insert(analysisCreditVouchers).values({
    name: input.name,
    codeHash: hashVoucherCode(code),
    codeHint: `${code.slice(0, 4)}••••${code.slice(-4)}`,
    rewardType: input.rewardType,
    creditQuantity,
    subscriptionDays,
    maxRedemptions: input.maxRedemptions,
    startsAt: input.startsAt ?? new Date(),
    expiresAt: input.expiresAt ?? null,
    creditExpiresInDays: input.creditExpiresInDays ?? getAnalysisCreditValidityDays(),
    createdBy: input.createdBy,
    internalNotes: input.internalNotes ?? null,
  }).onConflictDoNothing({
    target: analysisCreditVouchers.codeHash,
  }).returning()
  if (!voucher) {
    throw new BillingError(
      'VOUCHER_CODE_ALREADY_EXISTS',
      'Kode voucher sudah digunakan. Gunakan kode lain.',
    )
  }
  return { voucher, code }
}

export async function redeemAnalysisCreditVoucher(input: { userId: string; code: string }) {
  const codeHash = hashVoucherCode(input.code)
  return db.transaction(async (tx) => {
    const [voucher] = await tx.select().from(analysisCreditVouchers)
      .where(eq(analysisCreditVouchers.codeHash, codeHash)).for('update').limit(1)
    if (!voucher) throw new BillingError('VOUCHER_NOT_FOUND', 'Kode voucher tidak ditemukan.')
    const [already] = await tx.select({ id: analysisCreditVoucherRedemptions.id })
      .from(analysisCreditVoucherRedemptions).where(and(
        eq(analysisCreditVoucherRedemptions.voucherId, voucher.id),
        eq(analysisCreditVoucherRedemptions.userId, input.userId),
      )).limit(1)
    if (already) throw new BillingError('VOUCHER_ALREADY_REDEEMED', 'Voucher ini sudah pernah kamu gunakan.')
    const now = new Date()
    if (
      voucher.status !== 'active'
      || voucher.startsAt > now
      || (voucher.expiresAt && voucher.expiresAt <= now)
      || voucher.redemptionCount >= voucher.maxRedemptions
    ) throw new BillingError('VOUCHER_UNAVAILABLE', 'Voucher sudah tidak tersedia.')

    let entitlement: typeof resumeAiEntitlements.$inferSelect | null = null
    if (voucher.rewardType === 'langkah_go') {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${input.userId}))`)
      await tx.update(resumeAiEntitlements).set({ status: 'expired', updatedAt: now }).where(and(
        eq(resumeAiEntitlements.userId, input.userId),
        eq(resumeAiEntitlements.status, 'active'),
        lte(resumeAiEntitlements.validUntil, now),
      ))
      const [latest] = await tx.select().from(resumeAiEntitlements)
        .where(and(
          eq(resumeAiEntitlements.userId, input.userId),
          inArray(resumeAiEntitlements.status, ['scheduled', 'active', 'exhausted']),
          gt(resumeAiEntitlements.validUntil, now),
        ))
        .orderBy(desc(resumeAiEntitlements.validUntil)).for('update').limit(1)
      const defaultPlan = getDefaultGoPlan()
      const targetPlan = (voucher.subscriptionDays ? getGoPlanByDays(voucher.subscriptionDays) : null) ?? defaultPlan
      const period = resolveNextSubscriptionPeriod({
        now,
        latestValidUntil: latest?.validUntil,
        durationDays: voucher.subscriptionDays ?? targetPlan.days,
      })
      const [created] = await tx.insert(resumeAiEntitlements).values({
        userId: input.userId,
        status: period.status,
        maxGenerations: targetPlan.maxGenerations,
        dailyLimit: getResumeAiPassDailyLimit(),
        hourlyAttemptLimit: getResumeAiHourlyAttemptLimit(),
        periodAttemptLimit: targetPlan.periodAttemptLimit,
        validFrom: period.validFrom,
        validUntil: period.validUntil,
        purchasedAt: now,
      }).returning()
      entitlement = created
    }

    const redemptionId = randomUUID()
    const grantId = randomUUID()
    const [grant] = await tx.insert(analysisCreditGrants).values({
      id: grantId,
      userId: input.userId,
      sourceType: 'voucher',
      sourceId: redemptionId,
      entitlementId: entitlement?.id ?? null,
      quantity: voucher.creditQuantity,
      expiresAt: voucher.creditExpiresInDays ? addDays(now, voucher.creditExpiresInDays) : null,
    }).returning()
    await tx.insert(analysisCreditVoucherRedemptions).values({
      id: redemptionId,
      voucherId: voucher.id,
      userId: input.userId,
      rewardType: voucher.rewardType,
      creditQuantity: voucher.creditQuantity,
      creditGrantId: grant.id,
      entitlementId: entitlement?.id ?? null,
    })
    await tx.update(analysisCreditVouchers).set({
      redemptionCount: sql`${analysisCreditVouchers.redemptionCount} + 1`,
      updatedAt: now,
    }).where(eq(analysisCreditVouchers.id, voucher.id))
    return { grant, voucher, entitlement }
  })
}
