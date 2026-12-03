import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { getResumeAiPassSummary } from '@/features/resume-builder/services/resume-ai-pass.service'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  return NextResponse.json({ pass: await getResumeAiPassSummary(user.id) })
}

export async function POST() {
  return NextResponse.json(
    {
      error: 'Aktivasi paket sekarang dilakukan melalui checkout Langkah Go.',
      code: 'USE_PRODUCT_CHECKOUT',
      checkoutPath: '/dashboard/saldo#paket-langkah-go',
    },
    { status: 410 },
  )
}
