import { desc } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { analysisCreditVouchers } from '@/db/schema/wallet'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { requireAdminApi } from '@/features/auth/server'
import { GO_PLAN_CODES } from '@/features/wallet/lib/go-plans'
import { BillingError, createAnalysisCreditVoucher } from '@/features/wallet/services/wallet.service'
import { parseJsonBody } from '@/lib/http/parse-json'

const VOUCHER_CREATE_LIMIT = 20
const VOUCHER_CREATE_WINDOW_MS = 60_000

const VoucherBaseSchema = z.object({
  name: z.string().trim().min(3).max(120),
  code: z.string().trim().max(40).optional(),
  maxRedemptions: z.number().int().min(1).max(1_000_000),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  internalNotes: z.string().trim().max(1000).optional(),
})

const CreateSchema = z.discriminatedUnion('rewardType', [
  VoucherBaseSchema.extend({
    rewardType: z.literal('credit'),
    creditQuantity: z.number().int().min(1).max(1000),
  }),
  VoucherBaseSchema.extend({
    rewardType: z.literal('langkah_go'),
    goPlanCode: z.enum(GO_PLAN_CODES).optional(),
    creditQuantity: z.number().int().optional(),
  }),
])

export async function GET() {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  try {
    const vouchers = await db.select({ id: analysisCreditVouchers.id, name: analysisCreditVouchers.name, codeHint: analysisCreditVouchers.codeHint, rewardType: analysisCreditVouchers.rewardType, creditQuantity: analysisCreditVouchers.creditQuantity, subscriptionDays: analysisCreditVouchers.subscriptionDays, maxRedemptions: analysisCreditVouchers.maxRedemptions, redemptionCount: analysisCreditVouchers.redemptionCount, status: analysisCreditVouchers.status, startsAt: analysisCreditVouchers.startsAt, expiresAt: analysisCreditVouchers.expiresAt, createdAt: analysisCreditVouchers.createdAt }).from(analysisCreditVouchers).orderBy(desc(analysisCreditVouchers.createdAt)).limit(100)
    return NextResponse.json({ vouchers })
  } catch (error) {
    console.error('[admin/vouchers] list failed', error)
    return NextResponse.json({ error: 'Daftar voucher belum dapat dimuat.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const rateLimit = await consumeWindowRateLimit({
    key: `admin-voucher-create:${auth.user.id}`,
    limit: VOUCHER_CREATE_LIMIT,
    windowMs: VOUCHER_CREATE_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan pembuatan voucher. Tunggu sebentar lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  const parsed = await parseJsonBody(request, CreateSchema, 'Data voucher tidak valid.')
  if (!parsed.ok) return parsed.response

  try {
    const created = await createAnalysisCreditVoucher({
      createdBy: auth.user.id,
      ...parsed.data,
      startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : undefined,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
    })
    return NextResponse.json({ code: created.code, voucher: { id: created.voucher.id, name: created.voucher.name, codeHint: created.voucher.codeHint, rewardType: created.voucher.rewardType, creditQuantity: created.voucher.creditQuantity, subscriptionDays: created.voucher.subscriptionDays, maxRedemptions: created.voucher.maxRedemptions, status: created.voucher.status } }, { status: 201 })
  } catch (error) {
    if (error instanceof BillingError && error.code === 'VOUCHER_CODE_ALREADY_EXISTS') {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    if (error instanceof BillingError && error.code === 'VOUCHER_CODE_INVALID') {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const databaseError = error instanceof Error && 'cause' in error
      ? error.cause
      : error
    const safeDetails = databaseError && typeof databaseError === 'object'
      ? {
          code: 'code' in databaseError ? databaseError.code : undefined,
          constraint: 'constraint_name' in databaseError ? databaseError.constraint_name : undefined,
          message: 'message' in databaseError ? databaseError.message : undefined,
        }
      : { message: error instanceof Error ? error.message : String(error) }

    console.error('[admin/vouchers] create failed', safeDetails)
    return NextResponse.json(
      { error: 'Voucher gagal dibuat karena terjadi gangguan pada database. Silakan coba lagi.' },
      { status: 500 },
    )
  }
}
