import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { getCreditSummary } from '@/features/wallet/services/wallet.service'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  return NextResponse.json({ credits: await getCreditSummary(user.id) })
}
