import { count, eq, gt, and } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { paymentOrders } from '@/db/schema/wallet'
import { getCurrentUser, isAdminEmail } from '@/features/auth/server'
import { createDuitkuTransaction, getDuitkuMode, isDuitkuConfigured } from '@/features/wallet/services/duitku.service'
import {
  CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE,
  MAX_CUSTOM_ANALYSIS_CREDITS,
  MIN_CUSTOM_ANALYSIS_CREDITS,
} from '@/features/wallet/lib/config'
import { GO_PLAN_CODES } from '@/features/wallet/lib/go-plans'
import {
  attachProviderPayment,
  createPendingPaymentOrder,
  markPaymentOrderFailed,
  BillingError,
} from '@/features/wallet/services/wallet.service'

export const runtime = 'nodejs'

const BodySchema = z.discriminatedUnion('productCode', [
  z.object({
    productCode: z.enum([...GO_PLAN_CODES, 'ANALYSIS_CREDIT_5', 'ANALYSIS_CREDIT_10']),
    idempotencyKey: z.uuid(),
  }),
  z.object({
    productCode: z.literal(CUSTOM_ANALYSIS_CREDIT_PRODUCT_CODE),
    creditQuantity: z.number().int().min(MIN_CUSTOM_ANALYSIS_CREDITS).max(MAX_CUSTOM_ANALYSIS_CREDITS),
    idempotencyKey: z.uuid(),
  }),
])

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  const body = BodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Produk atau kunci pembayaran tidak valid.' }, { status: 400 })

  if (!isDuitkuConfigured()) {
    console.error('[billing/orders] Kredensial Duitku belum lengkap.')
    return NextResponse.json({ error: 'Pembayaran sementara belum tersedia. Hubungi bantuan.' }, { status: 503 })
  }

  let mode: 'sandbox' | 'production'
  try {
    mode = getDuitkuMode()
  } catch (error) {
    console.error('[billing/orders] Mode Duitku tidak valid:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Pembayaran sementara belum tersedia. Hubungi bantuan.' }, { status: 503 })
  }

  const appUrl = process.env.APP_URL?.trim().replace(/\/$/, '') || process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '')
  try {
    const url = new URL(appUrl ?? '')
    if (mode === 'production' && url.protocol !== 'https:') throw new Error('HTTPS diperlukan di mode production.')
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Protokol tidak valid.')
  } catch {
    console.error('[billing/orders] APP_URL untuk callback Duitku tidak valid.')
    return NextResponse.json({ error: 'Pembayaran sementara belum tersedia. Hubungi bantuan.' }, { status: 503 })
  }
  if (mode === 'sandbox' && process.env.NODE_ENV === 'production' && !isAdminEmail(user.email)) {
    return NextResponse.json({ error: 'Pembayaran nyata belum aktif. Silakan coba lagi setelah aktivasi Duitku Production.' }, { status: 503 })
  }

  let orderId: string | null = null
  try {
    const oneMinuteAgo = new Date(Date.now() - 60_000)
    const [recent] = await db.select({ value: count() }).from(paymentOrders).where(and(
      eq(paymentOrders.userId, user.id),
      gt(paymentOrders.createdAt, oneMinuteAgo),
    ))
    if ((recent?.value ?? 0) >= 3) {
      return NextResponse.json({ error: 'Terlalu banyak permintaan pembayaran. Tunggu satu menit lalu coba lagi.' }, { status: 429 })
    }

    const pending = await createPendingPaymentOrder({
      userId: user.id,
      productCode: body.data.productCode,
      creditQuantity: 'creditQuantity' in body.data ? body.data.creditQuantity : undefined,
      idempotencyKey: body.data.idempotencyKey,
      isSandbox: mode === 'sandbox',
    })
    orderId = pending.order.orderId
    if (pending.order.provider !== 'duitku' || pending.order.isSandbox !== (mode === 'sandbox')) {
      return NextResponse.json({ error: 'Pesanan lama memakai konfigurasi pembayaran berbeda. Buat pesanan baru.' }, { status: 409 })
    }
    if (pending.order.paymentLink && pending.order.providerTxnId) {
      return NextResponse.json({ order: pending.order, product: pending.product }, { status: 200 })
    }
    if (pending.order.status !== 'pending') {
      return NextResponse.json({ error: 'Pesanan pembayaran ini sudah selesai atau tidak aktif.' }, { status: 409 })
    }

    const provider = await createDuitkuTransaction({
      orderId: pending.order.orderId,
      amount: pending.order.expectedAmount,
      productDetails: `${pending.product.name} — Langkah Karier`,
      email: user.email ?? '',
      callbackUrl: `${appUrl}/api/webhooks/duitku`,
      returnUrl: `${appUrl}/dashboard/saldo?payment=return&order_id=${encodeURIComponent(pending.order.orderId)}`,
    })
    const order = await attachProviderPayment({
      orderId: pending.order.orderId,
      providerTxnId: provider.reference,
      providerFee: 0,
      totalPayment: pending.order.expectedAmount,
      paymentLink: provider.paymentUrl,
      qrString: null,
      vaNumber: null,
      expiresAt: provider.expiresAt,
      isSandbox: provider.isSandbox,
    })
    if (!order) throw new Error('Pesanan tidak dapat diperbarui setelah invoice Duitku dibuat.')
    return NextResponse.json({ order, product: pending.product }, { status: 201 })
  } catch (error) {
    if (orderId) await markPaymentOrderFailed(orderId, error instanceof Error ? error.message : 'Pembayaran gagal dibuat.').catch(() => undefined)
    if (error instanceof BillingError) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 })
    console.error('[billing/orders] create failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Pembayaran belum dapat dibuat. Coba lagi beberapa saat.' }, { status: 503 })
  }
}
