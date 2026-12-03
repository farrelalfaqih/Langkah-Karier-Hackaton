import { createHash, randomBytes, randomUUID } from 'crypto'

import { and, asc, desc, eq, gt, inArray, isNull, lte, notInArray, or, sql } from 'drizzle-orm'

import { db } from '@/db'
import { analyses } from '@/db/schema/analyses'
import {
  resolveAnalysisModelVersion,
  resolveRubricVersionForUser,
  V5_2_PROMPT_VERSION,
} from '@/features/analysis/lib/rubric-version'
import {
  analysisCreditGrants,
  analysisCreditUsages,
  analysisCreditVoucherRedemptions,
  analysisCreditVouchers,
  paymentOrders,
  products,
  resumeAiEntitlements,
} from '@/db/schema/wallet'
import {
  CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE,
  getAnalysisCreditsPerReport,
  getAnalysisCreditUnitPrice,
  getAnalysisCreditValidityDays,
  getCustomAnalysisCreditProduct,
  getMonetizationProduct,
  getMonetizationProducts,
  getResumeAiHourlyAttemptLimit,
  getResumeAiPassDailyLimit,
} from '@/features/wallet/lib/config'
import { GO_PLANS, getDefaultGoPlan, getGoPlan, getGoPlanByDays, type GoPlanCode } from '@/features/wallet/lib/go-plans'
import { creditQuantityFromPaidAmount, resolveNextSubscriptionPeriod } from '@/features/wallet/lib/wallet.logic'

import { BillingError } from './wallet.errors'
export { BillingError } from './wallet.errors'
export {
  createAnalysisCreditVoucher,
  generateVoucherCode,
  normalizeVoucherCode,
  redeemAnalysisCreditVoucher,
} from './voucher.service'

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

export async function activateScheduledResumeAiEntitlement(userId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`)
    const entitlements = await tx.select().from(resumeAiEntitlements)
      .where(and(
        eq(resumeAiEntitlements.userId, userId),
        inArray(resumeAiEntitlements.status, ['scheduled', 'active', 'exhausted']),
      ))
      .orderBy(asc(resumeAiEntitlements.validFrom))
      .for('update')

    for (const entitlement of entitlements) {
      if (entitlement.validUntil <= now && entitlement.status !== 'expired') {
        await tx.update(resumeAiEntitlements).set({ status: 'expired', updatedAt: now })
          .where(eq(resumeAiEntitlements.id, entitlement.id))
      }
    }

    const current = entitlements.find((entitlement) => (
      entitlement.status !== 'scheduled'
      && entitlement.validFrom <= now
      && entitlement.validUntil > now
    ))
    if (current) return current

    const scheduled = entitlements.find((entitlement) => (
      entitlement.status === 'scheduled'
      && entitlement.validFrom <= now
      && entitlement.validUntil > now
    ))
    if (!scheduled) return null

    const [activated] = await tx.update(resumeAiEntitlements).set({
      status: 'active',
      updatedAt: now,
    }).where(eq(resumeAiEntitlements.id, scheduled.id)).returning()
    return activated ?? null
  })
}

// Produk monetisasi dari konfigurasi — hanya sinkron ke DB saat definisi atau
// harga (termasuk jendela promo) berubah pada proses ini.
let lastSyncedProductsSignature: string | null = null

export async function syncMonetizationProducts(now = new Date()) {
  const configuredProducts = getMonetizationProducts(now)
  const signature = configuredProducts
    .map((product) => `${product.code}:${product.price}:${product.creditQuantity}:${product.packageDurationDays ?? ''}`)
    .join('|')
  if (lastSyncedProductsSignature === signature) return

  for (const product of configuredProducts) {
    await db.insert(products).values({
      code: product.code,
      kind: product.kind,
      name: product.name,
      description: product.description,
      price: product.price,
      creditQuantity: product.creditQuantity,
      packageDurationDays: product.packageDurationDays,
    }).onConflictDoUpdate({
      target: products.code,
      set: {
        kind: product.kind,
        name: product.name,
        description: product.description,
        price: product.price,
        creditQuantity: product.creditQuantity,
        packageDurationDays: product.packageDurationDays,
        active: true,
        updatedAt: now,
      },
    })
  }

  const activePackageCodes = GO_PLANS.map((plan) => plan.code)
  await db.update(products).set({
    active: false,
    updatedAt: now,
  }).where(and(
    eq(products.kind, 'package'),
    eq(products.active, true),
    notInArray(products.code, activePackageCodes),
  ))

  lastSyncedProductsSignature = signature
}

export async function createPendingPaymentOrder(input: {
  userId: string
  productCode: string
  creditQuantity?: number
  idempotencyKey: string
  isSandbox: boolean
}) {
  const now = new Date()
  const configured = input.productCode === CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE
    ? getCustomAnalysisCreditProduct(input.creditQuantity ?? 0)
    : getMonetizationProduct(input.productCode, now)
  if (!configured) throw new BillingError('PRODUCT_NOT_FOUND', 'Produk tidak ditemukan.')

  await syncMonetizationProducts(now)
  if (input.productCode === CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE) {
    await db.insert(products).values({
      code: configured.code,
      kind: configured.kind,
      name: configured.name,
      description: configured.description,
      price: configured.price,
      creditQuantity: configured.creditQuantity,
      packageDurationDays: null,
    }).onConflictDoUpdate({
      target: products.code,
      set: {
        name: configured.name,
        description: configured.description,
        price: configured.price,
        creditQuantity: configured.creditQuantity,
        active: true,
        updatedAt: new Date(),
      },
    })
  }
  const [product] = await db.select().from(products).where(and(
    eq(products.code, configured.code),
    eq(products.active, true),
  )).limit(1)
  if (!product) throw new BillingError('PRODUCT_NOT_FOUND', 'Produk sedang tidak tersedia.')

  const requestHash = createHash('sha256')
    .update(`${input.userId}:${product.code}:${product.price}:${product.creditQuantity}`)
    .digest('hex')
  const orderId = `LK${createHash('sha256').update(`${input.userId}:${input.idempotencyKey}`).digest('hex').slice(0, 24)}`

  await db.insert(paymentOrders).values({
    userId: input.userId,
    productId: product.id,
    orderId,
    provider: 'duitku',
    method: 'duitku_pop',
    expectedAmount: product.price,
    idempotencyKey: input.idempotencyKey,
    requestHash,
    isSandbox: input.isSandbox,
  }).onConflictDoNothing({ target: [paymentOrders.userId, paymentOrders.idempotencyKey] })

  const [order] = await db.select().from(paymentOrders).where(and(
    eq(paymentOrders.userId, input.userId),
    eq(paymentOrders.idempotencyKey, input.idempotencyKey),
  )).limit(1)
  if (!order) throw new Error('Pesanan pembayaran tidak dapat dibuat.')
  if (order.requestHash !== requestHash || order.productId !== product.id) {
    throw new BillingError('ORDER_MISMATCH', 'Kunci permintaan sudah digunakan untuk produk lain.')
  }
  return { order, product }
}

export async function attachProviderPayment(input: {
  orderId: string
  providerTxnId: string
  providerFee: number
  totalPayment: number
  paymentLink: string | null
  qrString: string | null
  vaNumber: string | null
  expiresAt: Date | null
  isSandbox: boolean
}) {
  const [order] = await db.update(paymentOrders).set({
    providerTxnId: input.providerTxnId,
    providerFee: input.providerFee,
    totalPayment: input.totalPayment,
    paymentLink: input.paymentLink,
    qrString: input.qrString,
    vaNumber: input.vaNumber,
    expiresAt: input.expiresAt,
    isSandbox: input.isSandbox,
    updatedAt: new Date(),
  }).where(and(
    eq(paymentOrders.orderId, input.orderId),
    eq(paymentOrders.status, 'pending'),
  )).returning()
  return order ?? null
}

export async function markPaymentOrderFailed(orderId: string, reason: string) {
  const [order] = await db.update(paymentOrders).set({
    status: 'failed',
    failureReason: reason.slice(0, 1000),
    updatedAt: new Date(),
  }).where(and(eq(paymentOrders.orderId, orderId), eq(paymentOrders.status, 'pending'))).returning()
  return order ?? null
}

export async function fulfillPaymentOrder(input: {
  orderId: string
  providerTxnId: string
  amount: number
  isSandbox: boolean
  completedAt: Date
}) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(paymentOrders)
      .where(eq(paymentOrders.orderId, input.orderId)).for('update').limit(1)
    if (!order) throw new BillingError('ORDER_NOT_FOUND', 'Pesanan pembayaran tidak ditemukan.')
    if (order.status === 'fulfilled') return order
    if (order.status !== 'pending' && order.status !== 'paid') {
      throw new BillingError('ORDER_MISMATCH', 'Pesanan tidak dapat dipenuhi pada status ini.')
    }
    if (
      order.providerTxnId !== input.providerTxnId
      || order.expectedAmount !== input.amount
      || order.isSandbox !== input.isSandbox
    ) {
      throw new BillingError('ORDER_MISMATCH', 'Nominal atau identitas pembayaran tidak cocok.')
    }

    const [product] = await tx.select().from(products).where(eq(products.id, order.productId)).limit(1)
    if (!product || !product.active) throw new BillingError('PRODUCT_NOT_FOUND', 'Produk pembayaran tidak ditemukan.')

    const now = new Date()
    let fulfilledResourceType: 'entitlement' | 'credit_grant'
    let fulfilledResourceId: string

    if (product.kind === 'package') {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${order.userId}))`)
      await tx.update(resumeAiEntitlements).set({ status: 'expired', updatedAt: now }).where(and(
        eq(resumeAiEntitlements.userId, order.userId),
        eq(resumeAiEntitlements.status, 'active'),
        lte(resumeAiEntitlements.validUntil, now),
      ))
      const [current] = await tx.select().from(resumeAiEntitlements)
        .where(and(
          eq(resumeAiEntitlements.userId, order.userId),
          inArray(resumeAiEntitlements.status, ['scheduled', 'active', 'exhausted']),
          gt(resumeAiEntitlements.validUntil, now),
        ))
        .orderBy(desc(resumeAiEntitlements.validUntil)).for('update').limit(1)
      const plan = getGoPlan(product.code) ?? getDefaultGoPlan()
      const durationDays = product.packageDurationDays ?? plan.days
      const period = resolveNextSubscriptionPeriod({ now, latestValidUntil: current?.validUntil, durationDays })
      const [entitlement] = await tx.insert(resumeAiEntitlements).values({
        userId: order.userId,
        status: period.status,
        maxGenerations: plan.maxGenerations,
        dailyLimit: getResumeAiPassDailyLimit(),
        hourlyAttemptLimit: getResumeAiHourlyAttemptLimit(),
        periodAttemptLimit: plan.periodAttemptLimit,
        validFrom: period.validFrom,
        validUntil: period.validUntil,
        purchasedAt: now,
      }).returning()

      if (product.creditQuantity > 0) {
        const [grant] = await tx.insert(analysisCreditGrants).values({
          userId: order.userId,
          sourceType: 'package_order',
          sourceId: order.id,
          entitlementId: entitlement.id,
          quantity: product.creditQuantity,
          expiresAt: addDays(now, getAnalysisCreditValidityDays()),
        }).onConflictDoNothing({ target: [analysisCreditGrants.sourceType, analysisCreditGrants.sourceId] }).returning()
        const resourceGrant = grant ?? (await tx.select().from(analysisCreditGrants).where(and(
          eq(analysisCreditGrants.sourceType, 'package_order'),
          eq(analysisCreditGrants.sourceId, order.id),
        )).limit(1))[0]
        if (!resourceGrant) throw new Error('Kredit paket tidak dapat dibuat.')
      }
      fulfilledResourceType = 'entitlement'
      fulfilledResourceId = entitlement.id
    } else {
      const creditUnitPrice = getAnalysisCreditUnitPrice()
      let purchasedCredits: number
      try {
        purchasedCredits = creditQuantityFromPaidAmount(order.expectedAmount, creditUnitPrice)
      } catch {
        throw new BillingError('ORDER_MISMATCH', 'Nominal pesanan tidak dapat dikonversi menjadi Kredit.')
      }
      const [grant] = await tx.insert(analysisCreditGrants).values({
        userId: order.userId,
        sourceType: 'purchase_order',
        sourceId: order.id,
        quantity: purchasedCredits,
        expiresAt: addDays(now, getAnalysisCreditValidityDays()),
      }).onConflictDoNothing({ target: [analysisCreditGrants.sourceType, analysisCreditGrants.sourceId] }).returning()
      const resourceGrant = grant ?? (await tx.select().from(analysisCreditGrants).where(and(
        eq(analysisCreditGrants.sourceType, 'purchase_order'),
        eq(analysisCreditGrants.sourceId, order.id),
      )).limit(1))[0]
      if (!resourceGrant) throw new Error('Kredit pembelian tidak dapat dibuat.')
      fulfilledResourceType = 'credit_grant'
      fulfilledResourceId = resourceGrant.id
    }

    const [fulfilled] = await tx.update(paymentOrders).set({
      status: 'fulfilled',
      amountPaid: input.amount,
      completedAt: input.completedAt,
      fulfilledAt: now,
      fulfilledResourceType,
      fulfilledResourceId,
      failureReason: null,
      updatedAt: now,
    }).where(eq(paymentOrders.id, order.id)).returning()
    return fulfilled
  })
}

export async function grantAnalysisCredits(input: {
  userId: string
  sourceType: string
  sourceId: string
  quantity: number
  expiresAt?: Date | null
}) {
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1) {
    throw new Error('Jumlah Kredit tidak valid.')
  }
  const [created] = await db.insert(analysisCreditGrants).values({
    userId: input.userId,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    quantity: input.quantity,
    expiresAt: input.expiresAt ?? null,
  }).onConflictDoNothing({ target: [analysisCreditGrants.sourceType, analysisCreditGrants.sourceId] }).returning()
  if (created) return created
  const [existing] = await db.select().from(analysisCreditGrants).where(and(
    eq(analysisCreditGrants.sourceType, input.sourceType),
    eq(analysisCreditGrants.sourceId, input.sourceId),
  )).limit(1)
  if (!existing) throw new Error('Kredit tidak dapat diberikan.')
  return existing
}

export async function getCreditSummary(userId: string) {
  const now = new Date()
  await db.update(analysisCreditGrants).set({ status: 'expired', updatedAt: now }).where(and(
    eq(analysisCreditGrants.userId, userId),
    eq(analysisCreditGrants.status, 'active'),
    lte(analysisCreditGrants.expiresAt, now),
  ))

  const grants = await db.select().from(analysisCreditGrants).where(eq(analysisCreditGrants.userId, userId))
    .orderBy(asc(analysisCreditGrants.expiresAt), asc(analysisCreditGrants.createdAt))
  const recentOrders = await db.select({
    id: paymentOrders.id,
    orderId: paymentOrders.orderId,
    status: paymentOrders.status,
    expectedAmount: paymentOrders.expectedAmount,
    paymentLink: paymentOrders.paymentLink,
    providerTxnId: paymentOrders.providerTxnId,
    expiresAt: paymentOrders.expiresAt,
    createdAt: paymentOrders.createdAt,
    productName: products.name,
    productCode: products.code,
    productKind: products.kind,
  }).from(paymentOrders).innerJoin(products, eq(products.id, paymentOrders.productId))
    .where(eq(paymentOrders.userId, userId)).orderBy(desc(paymentOrders.createdAt)).limit(20)

  const active = grants.filter((grant) => grant.status === 'active' && (!grant.expiresAt || grant.expiresAt > now))
  const totalCredits = active.reduce(
    (total, grant) => total + grant.quantity - grant.reservedQuantity - grant.consumedQuantity,
    0,
  )
  return {
    totalCredits,
    grants: active.map((grant) => ({
      ...grant,
      availableQuantity: grant.quantity - grant.reservedQuantity - grant.consumedQuantity,
    })),
    recentOrders,
  }
}

async function selectAvailableGrantForUpdate(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string) {
  const now = new Date()
  const creditsPerReport = getAnalysisCreditsPerReport()
  const [grant] = await tx.select().from(analysisCreditGrants).where(and(
    eq(analysisCreditGrants.userId, userId),
    eq(analysisCreditGrants.status, 'active'),
    or(isNull(analysisCreditGrants.expiresAt), gt(analysisCreditGrants.expiresAt, now)),
    sql`${analysisCreditGrants.quantity} - ${analysisCreditGrants.reservedQuantity} - ${analysisCreditGrants.consumedQuantity} >= ${creditsPerReport}`,
  )).orderBy(sql`${analysisCreditGrants.expiresAt} ASC NULLS LAST`, asc(analysisCreditGrants.createdAt)).for('update').limit(1)
  return grant ?? null
}

export async function createCreditFundedAnalysis(input: {
  userId: string
  /** Email user — dipakai kohort rollout rubrik (ADMIN_EMAILS). */
  email?: string | null
  analysisId: string
  idempotencyKey: string
  ipAddress: string | null
  targetRole: string
  careerLevel: string
  jobDescription: string | null
  cvFilename: string
  cvStoragePath: string | null
  pipelineState?: {
    version: 2
    stage: 'cv_parsed'
    parsedCvText: string
    savedAt: string
  } | null
}) {
  // Versi rubrik distempel SAAT CREATE (bukan saat selesai) supaya analisis
  // yang gagal punya tercatat versinya. Email menentukan kohort (ADMIN_EMAILS).
  const rubricVersion = resolveRubricVersionForUser()
  return db.transaction(async (tx) => {
    const [known] = await tx.select().from(analysisCreditUsages).where(and(
      eq(analysisCreditUsages.userId, input.userId),
      eq(analysisCreditUsages.idempotencyKey, input.idempotencyKey),
    )).limit(1)
    if (known) return { analysisId: known.analysisId, usageId: known.id, reused: true }

    const grant = await selectAvailableGrantForUpdate(tx, input.userId)
    const creditsPerReport = getAnalysisCreditsPerReport()
    if (!grant) throw new BillingError('INSUFFICIENT_ANALYSIS_CREDITS', `Diperlukan ${creditsPerReport} Kredit. Tambah kredit untuk melanjutkan.`)

    // Periksa lagi setelah grant terkunci. Request paralel dengan idempotency key
    // yang sama harus berhenti di sini dan tidak menambah reserved_quantity.
    const [knownAfterLock] = await tx.select().from(analysisCreditUsages).where(and(
      eq(analysisCreditUsages.userId, input.userId),
      eq(analysisCreditUsages.idempotencyKey, input.idempotencyKey),
    )).limit(1)
    if (knownAfterLock) return { analysisId: knownAfterLock.analysisId, usageId: knownAfterLock.id, reused: true }

    await tx.insert(analyses).values({
      id: input.analysisId,
      userId: input.userId,
      accessMethod: 'credit',
      ipAddress: input.ipAddress,
      candidateName: null,
      targetRole: input.targetRole,
      careerLevel: input.careerLevel,
      jobDescription: input.jobDescription,
      cvFilename: input.cvFilename,
      cvStoragePath: input.cvStoragePath,
      pipelineState: input.pipelineState ?? null,
      shareStatus: 'not_required',
      status: 'queued',
      rubricVersion,
      modelVersion: resolveAnalysisModelVersion(),
      promptVersion: V5_2_PROMPT_VERSION,
      taxonomyVersion: null,
    })
    const [usage] = await tx.insert(analysisCreditUsages).values({
      userId: input.userId,
      creditGrantId: grant.id,
      analysisId: input.analysisId,
      idempotencyKey: input.idempotencyKey,
      quantity: creditsPerReport,
    }).returning()
    await tx.update(analysisCreditGrants).set({
      reservedQuantity: sql`${analysisCreditGrants.reservedQuantity} + ${creditsPerReport}`,
      updatedAt: new Date(),
    }).where(and(
      eq(analysisCreditGrants.id, grant.id),
      sql`${analysisCreditGrants.quantity} - ${analysisCreditGrants.reservedQuantity} - ${analysisCreditGrants.consumedQuantity} >= ${creditsPerReport}`,
    ))
    return { analysisId: input.analysisId, usageId: usage.id, reused: false }
  })
}

export async function reserveCreditAnalysisRetry(input: {
  userId: string
  analysisId: string
  idempotencyKey: string
}) {
  return db.transaction(async (tx) => {
    const [known] = await tx.select().from(analysisCreditUsages).where(and(
      eq(analysisCreditUsages.userId, input.userId),
      eq(analysisCreditUsages.idempotencyKey, input.idempotencyKey),
    )).limit(1)
    if (known) return known
    const grant = await selectAvailableGrantForUpdate(tx, input.userId)
    const creditsPerReport = getAnalysisCreditsPerReport()
    if (!grant) throw new BillingError('INSUFFICIENT_ANALYSIS_CREDITS', `Diperlukan ${creditsPerReport} Kredit untuk mencoba kembali.`)
    const [knownAfterLock] = await tx.select().from(analysisCreditUsages).where(and(
      eq(analysisCreditUsages.userId, input.userId),
      eq(analysisCreditUsages.idempotencyKey, input.idempotencyKey),
    )).limit(1)
    if (knownAfterLock) return knownAfterLock
    const [usage] = await tx.insert(analysisCreditUsages).values({
      userId: input.userId,
      creditGrantId: grant.id,
      analysisId: input.analysisId,
      idempotencyKey: input.idempotencyKey,
      quantity: creditsPerReport,
    }).returning()
    await tx.update(analysisCreditGrants).set({
      reservedQuantity: sql`${analysisCreditGrants.reservedQuantity} + ${creditsPerReport}`,
      updatedAt: new Date(),
    }).where(and(
      eq(analysisCreditGrants.id, grant.id),
      sql`${analysisCreditGrants.quantity} - ${analysisCreditGrants.reservedQuantity} - ${analysisCreditGrants.consumedQuantity} >= ${creditsPerReport}`,
    ))
    return usage
  })
}

async function finalizeCreditUsage(analysisId: string, action: 'consume' | 'release') {
  return db.transaction(async (tx) => {
    const [usage] = await tx.select().from(analysisCreditUsages).where(and(
      eq(analysisCreditUsages.analysisId, analysisId),
      eq(analysisCreditUsages.status, 'reserved'),
    )).orderBy(desc(analysisCreditUsages.createdAt)).for('update').limit(1)
    if (!usage) return null
    const [grant] = await tx.select().from(analysisCreditGrants)
      .where(eq(analysisCreditGrants.id, usage.creditGrantId)).for('update').limit(1)
    if (!grant) throw new Error('Grant Kredit tidak ditemukan.')
    const now = new Date()
    const quantity = usage.quantity
    if (action === 'consume') {
      const consumed = grant.consumedQuantity + quantity
      const reserved = Math.max(0, grant.reservedQuantity - quantity)
      await tx.update(analysisCreditUsages).set({ status: 'consumed', consumedAt: now, updatedAt: now })
        .where(eq(analysisCreditUsages.id, usage.id))
      await tx.update(analysisCreditGrants).set({
        reservedQuantity: reserved,
        consumedQuantity: consumed,
        status: consumed + reserved >= grant.quantity ? 'exhausted' : grant.status,
        updatedAt: now,
      }).where(eq(analysisCreditGrants.id, grant.id))
    } else {
      const reserved = Math.max(0, grant.reservedQuantity - quantity)
      const expired = Boolean(grant.expiresAt && grant.expiresAt <= now)
      await tx.update(analysisCreditUsages).set({ status: 'released', releasedAt: now, updatedAt: now })
        .where(eq(analysisCreditUsages.id, usage.id))
      await tx.update(analysisCreditGrants).set({
        reservedQuantity: reserved,
        status: expired ? 'expired' : 'active',
        updatedAt: now,
      }).where(eq(analysisCreditGrants.id, grant.id))
    }
    return usage
  })
}

export function completeCreditAnalysis(analysisId: string) {
  return finalizeCreditUsage(analysisId, 'consume')
}

export function releaseCreditAnalysis(analysisId: string) {
  return finalizeCreditUsage(analysisId, 'release')
}

export async function recoverStaleAnalysis(input: {
  analysisId: string
  userId: string
  cutoff: Date
  now?: Date
}) {
  return db.transaction(async (tx) => {
    const now = input.now ?? new Date()
    const [analysis] = await tx
      .select({
        id: analyses.id,
        accessMethod: analyses.accessMethod,
      })
      .from(analyses)
      .where(and(
        eq(analyses.id, input.analysisId),
        eq(analyses.userId, input.userId),
        inArray(analyses.status, ['queued', 'processing']),
        lte(analyses.updatedAt, input.cutoff),
        isNull(analyses.deletedAt),
      ))
      .for('update')
      .limit(1)

    if (!analysis) {
      return { recovered: false, creditsReleased: 0 }
    }

    let creditsReleased = 0

    if (analysis.accessMethod === 'credit') {
      const [usage] = await tx
        .select()
        .from(analysisCreditUsages)
        .where(and(
          eq(analysisCreditUsages.analysisId, analysis.id),
          eq(analysisCreditUsages.status, 'reserved'),
        ))
        .orderBy(desc(analysisCreditUsages.createdAt))
        .for('update')
        .limit(1)

      if (usage) {
        const [grant] = await tx
          .select()
          .from(analysisCreditGrants)
          .where(eq(analysisCreditGrants.id, usage.creditGrantId))
          .for('update')
          .limit(1)

        if (!grant) {
          throw new Error('Grant Kredit untuk analisis lama tidak ditemukan.')
        }

        creditsReleased = usage.quantity
        const reservedQuantity = Math.max(
          0,
          grant.reservedQuantity - usage.quantity,
        )
        const expired = Boolean(
          grant.expiresAt && grant.expiresAt <= now,
        )

        await tx
          .update(analysisCreditUsages)
          .set({
            status: 'released',
            releasedAt: now,
            updatedAt: now,
          })
          .where(and(
            eq(analysisCreditUsages.id, usage.id),
            eq(analysisCreditUsages.status, 'reserved'),
          ))

        await tx
          .update(analysisCreditGrants)
          .set({
            reservedQuantity,
            status: expired ? 'expired' : 'active',
            updatedAt: now,
          })
          .where(eq(analysisCreditGrants.id, grant.id))
      }
    }

    await tx
      .update(analyses)
      .set({
        status: 'failed',
        errorMessage:
          '[AI_TIMEOUT] Proses analisis terhenti sebelum laporan selesai. Status dipulihkan otomatis agar proses dapat dicoba kembali.',
        updatedAt: now,
      })
      .where(and(
        eq(analyses.id, analysis.id),
        inArray(analyses.status, ['queued', 'processing']),
      ))

    return { recovered: true, creditsReleased }
  })
}
