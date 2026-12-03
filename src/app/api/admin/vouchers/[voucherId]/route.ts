import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { analysisCreditVouchers } from '@/db/schema/wallet'
import { requireAdminApi } from '@/features/auth/server'

const UpdateSchema = z.object({ status: z.enum(['active', 'paused', 'revoked']) })

export async function PATCH(request: Request, context: { params: Promise<{ voucherId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { voucherId } = await context.params
  if (!z.uuid().safeParse(voucherId).success) {
    return NextResponse.json({ error: 'ID voucher tidak valid.' }, { status: 400 })
  }
  const parsed = UpdateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Status voucher tidak valid.' }, { status: 400 })
  const [voucher] = await db.update(analysisCreditVouchers).set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(analysisCreditVouchers.id, voucherId)).returning()
  if (!voucher) return NextResponse.json({ error: 'Voucher tidak ditemukan.' }, { status: 404 })
  return NextResponse.json({ voucher })
}

export async function DELETE(_request: Request, context: { params: Promise<{ voucherId: string }> }) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response
  const { voucherId } = await context.params
  if (!z.uuid().safeParse(voucherId).success) {
    return NextResponse.json({ error: 'ID voucher tidak valid.' }, { status: 400 })
  }
  const [voucher] = await db.delete(analysisCreditVouchers).where(and(
    eq(analysisCreditVouchers.id, voucherId),
    eq(analysisCreditVouchers.redemptionCount, 0),
  )).returning({ id: analysisCreditVouchers.id })
  if (!voucher) {
    return NextResponse.json(
      { error: 'Voucher tidak ditemukan atau sudah pernah diklaim. Cabut voucher untuk menghentikan klaim baru.' },
      { status: 409 },
    )
  }
  return NextResponse.json({ success: true })
}
