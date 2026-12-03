import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { db } from '@/db'
import { users } from '@/db/schema/auth'
import { consumeWindowRateLimit } from '@/features/auth/security/rate-limit-store'
import { requireAdminApi } from '@/features/auth/server'
import { revokeAllUserSessions } from '@/lib/auth/session'

const REVOKE_SESSIONS_LIMIT = 20
const REVOKE_SESSIONS_WINDOW_MS = 60_000

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { userId } = await params
  if (!z.uuid().safeParse(userId).success) {
    return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 })
  }

  const rateLimit = await consumeWindowRateLimit({
    key: `admin-revoke-sessions:${auth.user.id}`,
    limit: REVOKE_SESSIONS_LIMIT,
    windowMs: REVOKE_SESSIONS_WINDOW_MS,
  })
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan cabut sesi. Tunggu sebentar lalu coba lagi.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) } },
    )
  }

  try {
    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: 'Sesi akun admin yang sedang digunakan tidak dapat dicabut.' },
        { status: 400 },
      )
    }

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)

    if (!user) {
      return NextResponse.json(
        { error: 'Pengguna tidak ditemukan.' },
        { status: 404 },
      )
    }

    await revokeAllUserSessions(user.id)

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error(
      'ADMIN_REVOKE_USER_SESSIONS_FAILED',
      error instanceof Error ? error.message : error,
    )

    return NextResponse.json(
      { error: 'Gagal mencabut sesi pengguna.' },
      { status: 500 },
    )
  }
}
