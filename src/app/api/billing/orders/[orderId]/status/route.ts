import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { paymentOrders } from '@/db/schema/wallet'
import { getCurrentUser } from '@/features/auth/server'
import { isPaymentLinkExpired } from '@/features/wallet/lib/payment-link-status'

export const runtime = 'nodejs'

export async function POST(_: Request, context: { params: Promise<{ orderId: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  const { orderId } = await context.params
  const [order] = await db.select().from(paymentOrders).where(and(
    eq(paymentOrders.orderId, orderId),
    eq(paymentOrders.userId, user.id),
  )).limit(1)
  if (!order) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 })
  if (order.status === 'fulfilled') return NextResponse.json({ order })
  if (!order.providerTxnId) return NextResponse.json({ error: 'Transaksi pembayaran belum tersedia.' }, { status: 409 })

  // Pesanan Duitku mengandalkan callback server-to-server untuk memperbarui
  // status di database — polling cukup membaca kondisi terkini.
  return NextResponse.json({ order, paymentLinkExpired: isPaymentLinkExpired(order) })
}
