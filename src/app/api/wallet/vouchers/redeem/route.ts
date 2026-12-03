import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getCurrentUser } from '@/features/auth/server'
import { BillingError, redeemAnalysisCreditVoucher } from '@/features/wallet/services/wallet.service'

const BodySchema = z.object({ code: z.string().trim().min(6).max(64) })

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  const parsed = BodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Kode voucher tidak valid.' }, { status: 400 })
  try {
    const result = await redeemAnalysisCreditVoucher({ userId: user.id, code: parsed.data.code })
    return NextResponse.json({
      success: true,
      rewardType: result.voucher.rewardType,
      credits: result.grant.quantity,
      subscriptionDays: result.voucher.subscriptionDays,
    })
  } catch (error) {
    if (error instanceof BillingError) return NextResponse.json({ error: error.message, code: error.code }, { status: 409 })
    console.error('[credit-voucher/redeem]', error)
    return NextResponse.json({ error: 'Voucher belum dapat ditukar.' }, { status: 500 })
  }
}
