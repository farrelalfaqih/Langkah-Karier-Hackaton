import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'

import {
  getSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session'

export interface AuthenticatedUser {
  id: string
  email: string | null
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

    if (!token) return null

    const result = await getSession(token)

    if (!result?.user) return null

    return {
      id: result.user.id,
      email: result.user.email,
    }
  } catch {
    return null
  }
}

export async function requireUser(
  nextPath = '/dashboard',
): Promise<AuthenticatedUser> {
  const user = await getCurrentUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`)
  }

  return user
}

export function isAdminEmail(
  email: string | null | undefined,
): boolean {
  if (!email) return false

  const configured = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)

  return configured.includes(email.trim().toLowerCase())
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser('/dashboard/admin/pembayaran')

  if (!isAdminEmail(user.email)) {
    redirect('/dashboard')
  }

  return user
}

export type AdminApiAuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse }

export async function requireAdminApi(): Promise<AdminApiAuthResult> {
  const user = await getCurrentUser()
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Tidak terautentikasi.' },
        { status: 401 },
      ),
    }
  }
  if (!isAdminEmail(user.email)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Akses ditolak.' },
        { status: 403 },
      ),
    }
  }
  return { ok: true, user }
}
