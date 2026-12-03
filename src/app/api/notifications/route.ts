import { NextResponse } from 'next/server'

import { getCurrentUser } from '@/features/auth/server'
import { getUserNotifications } from '@/features/notifications/services/notifications.service'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const items = await getUserNotifications(user.id)

  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } })
}
