import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { getCurrentSessionUser, getCurrentUser } from '@/features/auth/server'
import { getUserNotifications } from '@/features/notifications/services/notifications.service'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getCurrentSessionUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const items = await getUserNotifications(user.id)
  const lastSeenAt = user.notificationsSeenAt?.getTime() ?? 0

  return NextResponse.json(
    { items, lastSeenAt },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}

export async function POST() {
  const user = await getCurrentUser()

  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
  }

  const now = new Date()
  await db
    .update(users)
    .set({ notificationsSeenAt: now })
    .where(eq(users.id, user.id))

  return NextResponse.json(
    { ok: true, lastSeenAt: now.getTime() },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
