import { NextRequest, NextResponse } from 'next/server'

import { db } from '@/db'
import { paymentOrders, paymentWebhookEvents } from '@/db/schema/wallet'
import { eq } from 'drizzle-orm'
import {
  duitkuCallbackEventKey,
  isDuitkuConfigured,
  verifyDuitkuCallbackSignature,
} from '@/features/wallet/services/duitku.service'
import { fulfillPaymentOrder } from '@/features/wallet/services/wallet.service'

export const runtime = 'nodejs'

/**
 * Callback Duitku POP (x-www-form-urlencoded).
 * Signature = HMAC-SHA256(merchantCode + amount + merchantOrderId, merchantKey).
 * Hanya resultCode "00" (sukses) yang memenuhi pesanan;resultCode dari
 * redirect TIDAK PERNAH dipakai untuk memperbarui status (dapat dipalsukan).
 */
export async function POST(request: NextRequest) {
  try {
    if (!isDuitkuConfigured()) {
      return NextResponse.json({ error: 'Duitku belum dikonfigurasi.' }, { status: 503 })
    }

    const form = await request.formData().catch(() => null)
    if (!form) {
      return NextResponse.json({ error: 'Payload callback tidak valid.' }, { status: 400 })
    }

    const field = (name: string) => form.get(name)?.toString() ?? ''
    const merchantCode = field('merchantCode')
    const amount = field('amount')
    const merchantOrderId = field('merchantOrderId')
    const resultCode = field('resultCode')
    const reference = field('reference')

    const signature = field('signature')
    const validSignature = verifyDuitkuCallbackSignature({
      merchantCode,
      amount,
      merchantOrderId,
      signature,
    })

    const eventKey = duitkuCallbackEventKey({ merchantCode, amount, merchantOrderId, reference, resultCode, signature })
    await db.insert(paymentWebhookEvents).values({
      provider: 'duitku',
      providerEventKey: eventKey,
      providerTxnId: reference,
      orderId: merchantOrderId,
      payload: Object.fromEntries([...form.entries()].filter(([key]) => key !== 'signature')),
    }).onConflictDoNothing({ target: paymentWebhookEvents.providerEventKey })

    if (!validSignature || merchantCode !== process.env.DUITKU_MERCHANT_CODE?.trim()) {
      await db.update(paymentWebhookEvents).set({
        status: 'failed',
        errorMessage: 'Signature callback Duitku tidak valid.',
        processedAt: new Date(),
      }).where(eq(paymentWebhookEvents.providerEventKey, eventKey))
      console.error('[duitku-webhook] invalid callback signature.')
      return NextResponse.json({ error: 'Signature tidak valid.' }, { status: 401 })
    }

    const [order] = await db
      .select({
        orderId: paymentOrders.orderId,
        expectedAmount: paymentOrders.expectedAmount,
        isSandbox: paymentOrders.isSandbox,
        status: paymentOrders.status,
      })
      .from(paymentOrders)
      .where(eq(paymentOrders.orderId, merchantOrderId))
      .limit(1)

    if (!order) {
      await db.update(paymentWebhookEvents).set({
        status: 'failed',
        errorMessage: 'Pesanan tidak ditemukan.',
        processedAt: new Date(),
      }).where(eq(paymentWebhookEvents.providerEventKey, eventKey))
      return NextResponse.json({ ok: true, note: 'Pesanan tidak ditemukan.' })
    }

    if (Number(amount) !== order.expectedAmount) {
      await db.update(paymentWebhookEvents).set({
        status: 'failed',
        errorMessage: `Jumlah pembayaran tidak cocok (diharapkan ${order.expectedAmount}).`,
        processedAt: new Date(),
      }).where(eq(paymentWebhookEvents.providerEventKey, eventKey))
      console.error('[duitku-webhook] amount mismatch:', amount, 'vs', order.expectedAmount)
      return NextResponse.json({ ok: true, note: 'Jumlah tidak cocok.' })
    }

    if (resultCode === '00') {
      await fulfillPaymentOrder({
        orderId: merchantOrderId,
        providerTxnId: reference,
        amount: Number(amount),
        isSandbox: order.isSandbox,
        completedAt: new Date(),
      })
      await db.update(paymentWebhookEvents).set({
        status: 'processed',
        errorMessage: null,
        processedAt: new Date(),
      }).where(eq(paymentWebhookEvents.providerEventKey, eventKey))
      return NextResponse.json({ success: true })
    }

    // resultCode selain 00 (mis. 02 gagal/kedaluwarsa): catat, biarkan pesanan
    // tetap pending agar pengguna dapat membuat invoice ulang.
    await db.update(paymentWebhookEvents).set({
      status: 'failed',
      errorMessage: `Callback Duitku resultCode=${resultCode || 'kosong'}.`,
      processedAt: new Date(),
    }).where(eq(paymentWebhookEvents.providerEventKey, eventKey))
    return NextResponse.json({ ok: true, note: 'Pembayaran belum sukses.' })
  } catch (error) {
    console.error('[duitku-webhook] processing failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Webhook belum dapat diproses.' }, { status: 500 })
  }
}
