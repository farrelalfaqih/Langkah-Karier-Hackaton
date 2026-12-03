import { and, count, desc, eq, gt, gte, inArray, lt } from 'drizzle-orm'

import { db } from '@/db'
import { resumeAiEntitlements, resumeAiGenerations } from '@/db/schema/wallet'
import { getJakartaDayWindow, resolveResumeAiDailyLimit, resolveResumeAiPassMode, resolveResumeAiPassStatus, type ResumeAiPassMode } from '@/features/resume-builder/lib/resume-ai-pass.logic'
import {
  getResumeAiCooldownSeconds,
  getResumeAiHourlyAttemptLimit,
  getResumeAiLimitedDailyLimit,
  getResumeAiPassDailyLimit,
} from '@/features/wallet/lib/config'
import { getDefaultGoPlan } from '@/features/wallet/lib/go-plans'
import { activateScheduledResumeAiEntitlement } from '@/features/wallet/services/wallet.service'

export type ResumeAiPassStatus = 'none' | 'active' | 'expired' | 'exhausted' | 'suspended'

export interface ResumeAiPassSummary {
  status: ResumeAiPassStatus
  hasAccess: boolean
  hasPackage: boolean
  mode: ResumeAiPassMode
  validUntil: string | null
  maxGenerations: number
  usedGenerations: number
  remainingGenerations: number
  dailyLimit: number
  limitedDailyLimit: number
  usedToday: number
  remainingToday: number
  hourlyAttemptLimit: number
  periodAttemptLimit: number
  usedPeriodAttempts: number
  nextDailyResetAt: string
}

export class ResumeAiPassError extends Error {
  constructor(
    public readonly code: 'PASS_UNAVAILABLE' | 'DAILY_LIMIT' | 'HOURLY_LIMIT' | 'PERIOD_LIMIT' | 'COOLDOWN' | 'IN_PROGRESS',
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'ResumeAiPassError'
  }
}

function deriveStatus(
  entitlement: typeof resumeAiEntitlements.$inferSelect,
  now: Date,
): Exclude<ResumeAiPassStatus, 'none'> {
  return resolveResumeAiPassStatus({
    storedStatus: entitlement.status as 'active' | 'expired' | 'exhausted' | 'suspended',
    validUntil: entitlement.validUntil,
    generationCount: entitlement.generationCount,
    maxGenerations: entitlement.maxGenerations,
    now,
  })
}

async function countDailyUsage(entitlementId: string, now: Date) {
  const { start } = getJakartaDayWindow(now)
  const [dailyUsage] = await db
    .select({ value: count() })
    .from(resumeAiGenerations)
    .where(and(
      eq(resumeAiGenerations.entitlementId, entitlementId),
      eq(resumeAiGenerations.status, 'completed'),
      gte(resumeAiGenerations.completedAt, start),
    ))

  return dailyUsage?.value ?? 0
}

async function countPeriodAttempts(entitlementId: string) {
  const [attempts] = await db
    .select({ value: count() })
    .from(resumeAiGenerations)
    .where(eq(resumeAiGenerations.entitlementId, entitlementId))
  return attempts?.value ?? 0
}

export async function getResumeAiPassSummary(userId: string): Promise<ResumeAiPassSummary> {
  const now = new Date()
  const { end } = getJakartaDayWindow(now)
  await activateScheduledResumeAiEntitlement(userId, now)
  const entitlements = await db
    .select()
    .from(resumeAiEntitlements)
    .where(eq(resumeAiEntitlements.userId, userId))
    .orderBy(desc(resumeAiEntitlements.createdAt))
    .limit(20)

  const entitlement = entitlements.find((item) => item.status !== 'scheduled' && deriveStatus(item, now) === 'active')
    ?? entitlements.find((item) => item.status !== 'scheduled')

  if (!entitlement) {
    const defaultPlan = getDefaultGoPlan()
    return {
      status: 'none',
      hasAccess: false,
      hasPackage: false,
      mode: 'normal',
      validUntil: null,
      maxGenerations: defaultPlan.maxGenerations,
      usedGenerations: 0,
      remainingGenerations: defaultPlan.maxGenerations,
      dailyLimit: getResumeAiPassDailyLimit(),
      limitedDailyLimit: getResumeAiLimitedDailyLimit(),
      usedToday: 0,
      remainingToday: getResumeAiPassDailyLimit(),
      hourlyAttemptLimit: getResumeAiHourlyAttemptLimit(),
      periodAttemptLimit: defaultPlan.periodAttemptLimit,
      usedPeriodAttempts: 0,
      nextDailyResetAt: end.toISOString(),
    }
  }

  const status = deriveStatus(entitlement, now)
  const packageValidUntil = entitlements
    .filter((item) => ['scheduled', 'active', 'exhausted'].includes(item.status) && item.validUntil > now)
    .reduce((latest, item) => item.validUntil > latest ? item.validUntil : latest, entitlement.validUntil)
  const mode = resolveResumeAiPassMode(entitlement)
  const effectiveDailyLimit = resolveResumeAiDailyLimit({
    mode,
    normalDailyLimit: entitlement.dailyLimit,
    limitedDailyLimit: getResumeAiLimitedDailyLimit(),
  })
  const [usedToday, usedPeriodAttempts] = await Promise.all([
    countDailyUsage(entitlement.id, now),
    countPeriodAttempts(entitlement.id),
  ])

  return {
    status,
    hasAccess: status === 'active',
    hasPackage: status === 'active',
    mode,
    validUntil: packageValidUntil.toISOString(),
    maxGenerations: entitlement.maxGenerations,
    usedGenerations: entitlement.generationCount,
    remainingGenerations: Math.max(0, entitlement.maxGenerations - entitlement.generationCount),
    dailyLimit: effectiveDailyLimit,
    limitedDailyLimit: getResumeAiLimitedDailyLimit(),
    usedToday,
    remainingToday: Math.max(0, effectiveDailyLimit - usedToday),
    hourlyAttemptLimit: entitlement.hourlyAttemptLimit,
    periodAttemptLimit: entitlement.periodAttemptLimit,
    usedPeriodAttempts,
    nextDailyResetAt: end.toISOString(),
  }
}

export async function startResumeAiGeneration(input: {
  userId: string
  resumeId: string
  requestKey: string
  sectionType: string
}) {
  await activateScheduledResumeAiEntitlement(input.userId)
  const [knownRequest] = await db
    .select()
    .from(resumeAiGenerations)
    .where(and(
      eq(resumeAiGenerations.requestKey, input.requestKey),
      eq(resumeAiGenerations.userId, input.userId),
      eq(resumeAiGenerations.resumeId, input.resumeId),
    ))
    .limit(1)

  if (knownRequest?.status === 'completed') {
    return { generation: knownRequest, reused: true }
  }

  if (
    knownRequest?.status === 'processing'
    && (knownRequest.leaseExpiresAt?.getTime() ?? knownRequest.startedAt.getTime() + 2 * 60 * 1000) > Date.now()
  ) {
    throw new ResumeAiPassError('IN_PROGRESS', 'Permintaan AI yang sama masih diproses. Tunggu hingga selesai.')
  }

  return db.transaction(async (tx) => {
    const now = new Date()
    const leaseExpiresAt = new Date(now.getTime() + 2 * 60 * 1000)
    const staleBefore = new Date(now.getTime() - 2 * 60 * 1000)
    const [entitlement] = await tx
      .select()
      .from(resumeAiEntitlements)
      .where(and(
        eq(resumeAiEntitlements.userId, input.userId),
        inArray(resumeAiEntitlements.status, ['active', 'exhausted']),
        gt(resumeAiEntitlements.validUntil, now),
      ))
      .orderBy(desc(resumeAiEntitlements.createdAt))
      .for('update')
      .limit(1)

    if (!entitlement) {
      throw new ResumeAiPassError('PASS_UNAVAILABLE', 'Paket Langkah Go belum aktif. Beli paket untuk menggunakan AI Builder.')
    }

    const [existingRequest] = await tx
      .select()
      .from(resumeAiGenerations)
      .where(and(
        eq(resumeAiGenerations.requestKey, input.requestKey),
        eq(resumeAiGenerations.userId, input.userId),
      ))
      .limit(1)

    if (existingRequest?.status === 'completed') {
      return { generation: existingRequest, reused: true }
    }

    await tx.update(resumeAiGenerations).set({
      status: 'failed',
      failureReason: 'Proses sebelumnya berhenti sebelum selesai.',
      leaseExpiresAt: null,
      updatedAt: now,
    }).where(and(
      eq(resumeAiGenerations.userId, input.userId),
      eq(resumeAiGenerations.status, 'processing'),
      lt(resumeAiGenerations.startedAt, staleBefore),
    ))

    const [running] = await tx
      .select({ id: resumeAiGenerations.id })
      .from(resumeAiGenerations)
      .where(and(
        eq(resumeAiGenerations.userId, input.userId),
        eq(resumeAiGenerations.status, 'processing'),
      ))
      .limit(1)

    if (running) {
      throw new ResumeAiPassError('IN_PROGRESS', 'Masih ada proses AI CV yang berjalan di akunmu. Tunggu hingga selesai.')
    }

    const status = deriveStatus(entitlement, now)
    if (status !== 'active') {
      await tx.update(resumeAiEntitlements).set({ status, updatedAt: now }).where(eq(resumeAiEntitlements.id, entitlement.id))
      throw new ResumeAiPassError(
        'PASS_UNAVAILABLE',
        status === 'suspended'
          ? 'Akses AI Builder untuk akunmu sedang ditangguhkan.'
          : 'Paket Langkah Go sudah berakhir atau batas pemakaian wajar sudah tercapai.',
      )
    }

    const mode = resolveResumeAiPassMode(entitlement)
    const effectiveDailyLimit = resolveResumeAiDailyLimit({
      mode,
      normalDailyLimit: entitlement.dailyLimit,
      limitedDailyLimit: getResumeAiLimitedDailyLimit(),
    })
    const { start, end } = getJakartaDayWindow(now)
    const hourStart = new Date(now.getTime() - 60 * 60 * 1000)
    const [[hourlyAttempts], [dailyUsage], [periodAttempts]] = await Promise.all([
      tx.select({ value: count() }).from(resumeAiGenerations).where(and(
        eq(resumeAiGenerations.entitlementId, entitlement.id),
        gte(resumeAiGenerations.createdAt, hourStart),
      )),
      tx.select({ value: count() }).from(resumeAiGenerations).where(and(
        eq(resumeAiGenerations.entitlementId, entitlement.id),
        eq(resumeAiGenerations.status, 'completed'),
        gte(resumeAiGenerations.completedAt, start),
      )),
      tx.select({ value: count() }).from(resumeAiGenerations).where(
        eq(resumeAiGenerations.entitlementId, entitlement.id),
      ),
    ])

    if ((hourlyAttempts?.value ?? 0) >= entitlement.hourlyAttemptLimit) {
      throw new ResumeAiPassError(
        'HOURLY_LIMIT',
        `Batas wajar ${entitlement.hourlyAttemptLimit} permintaan per jam sudah tercapai. Coba lagi sebentar.`,
        60,
      )
    }

    if ((dailyUsage?.value ?? 0) >= effectiveDailyLimit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 1000))
      throw new ResumeAiPassError(
        'DAILY_LIMIT',
        mode === 'limited'
          ? `Mode terbatas maksimal ${effectiveDailyLimit} proses AI berhasil per hari sudah tercapai. Kamu bisa memakai AI lagi setelah reset harian.`
          : `Batas ${effectiveDailyLimit} proses AI berhasil hari ini sudah tercapai. Edit manual dan unduh tetap dapat digunakan.`,
        retryAfterSeconds,
      )
    }

    const isRetryingKnownFailure = existingRequest?.status === 'failed'
    if (!isRetryingKnownFailure && (periodAttempts?.value ?? 0) >= entitlement.periodAttemptLimit) {
      throw new ResumeAiPassError(
        'PERIOD_LIMIT',
        'Batas pemakaian wajar AI Builder untuk masa aktif paket ini sudah tercapai.',
      )
    }

    const cooldownSeconds = getResumeAiCooldownSeconds()
    if (entitlement.lastUsedAt) {
      const availableAt = entitlement.lastUsedAt.getTime() + cooldownSeconds * 1000
      if (availableAt > now.getTime()) {
        const retryAfterSeconds = Math.max(1, Math.ceil((availableAt - now.getTime()) / 1000))
        throw new ResumeAiPassError('COOLDOWN', `Tunggu ${retryAfterSeconds} detik sebelum menggunakan AI lagi.`, retryAfterSeconds)
      }
    }

    if (existingRequest?.status === 'failed') {
      const [generation] = await tx.update(resumeAiGenerations).set({
        entitlementId: entitlement.id,
        resumeId: input.resumeId,
        sectionType: input.sectionType,
        status: 'processing',
        result: null,
        failureReason: null,
        startedAt: now,
        leaseExpiresAt,
        completedAt: null,
        updatedAt: now,
      }).where(eq(resumeAiGenerations.id, existingRequest.id)).returning()
      return { generation, reused: false }
    }

    const [generation] = await tx.insert(resumeAiGenerations).values({
      entitlementId: entitlement.id,
      userId: input.userId,
      resumeId: input.resumeId,
      requestKey: input.requestKey,
      sectionType: input.sectionType,
      status: 'processing',
      startedAt: now,
      leaseExpiresAt,
    }).returning()

    return { generation, reused: false }
  })
}

export async function completeResumeAiGeneration(generationId: string, result: unknown) {
  return db.transaction(async (tx) => {
    const now = new Date()
    const [generation] = await tx
      .select()
      .from(resumeAiGenerations)
      .where(eq(resumeAiGenerations.id, generationId))
      .for('update')
      .limit(1)

    if (!generation) throw new Error('Riwayat generate AI tidak ditemukan.')
    if (generation.status === 'completed') return generation
    if (generation.status !== 'processing') throw new Error('Proses AI sudah tidak aktif.')

    const [entitlement] = await tx
      .select()
      .from(resumeAiEntitlements)
      .where(eq(resumeAiEntitlements.id, generation.entitlementId))
      .for('update')
      .limit(1)

    if (!entitlement) throw new Error('Paket Langkah Go tidak ditemukan.')
    const nextCount = Math.min(entitlement.maxGenerations, entitlement.generationCount + 1)

    const [completed] = await tx.update(resumeAiGenerations).set({
      status: 'completed',
      result,
      failureReason: null,
      leaseExpiresAt: null,
      completedAt: now,
      updatedAt: now,
    }).where(eq(resumeAiGenerations.id, generation.id)).returning()

    await tx.update(resumeAiEntitlements).set({
      generationCount: nextCount,
      status: entitlement.status === 'exhausted' ? 'active' : entitlement.status,
      lastUsedAt: now,
      updatedAt: now,
    }).where(eq(resumeAiEntitlements.id, entitlement.id))

    return completed
  })
}

export async function failResumeAiGeneration(generationId: string, reason: string) {
  const [failed] = await db.update(resumeAiGenerations).set({
    status: 'failed',
    failureReason: reason.slice(0, 1000),
    leaseExpiresAt: null,
    updatedAt: new Date(),
  }).where(and(
    eq(resumeAiGenerations.id, generationId),
    eq(resumeAiGenerations.status, 'processing'),
  )).returning()

  return failed ?? null
}
