import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session'

export interface AuthenticatedUser {
  id: string
  email: string | null
}

export interface SessionUserProfile {
  id: string
  email: string
  fullName: string | null
  leaderboardVisible: boolean
  leaderboardAlias: string | null
  emailVerifiedAt: Date | null
  notificationsSeenAt: Date | null
  updatedAt: Date
  avatarUrl: string | null
  hasGoogle: boolean
  hasPassword: boolean
}

const getCachedSession = cache(async () => {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

    if (!token) return null

    return await getSession(token)
  } catch {
    return null
  }
})

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const result = await getCachedSession()
  if (!result?.user) return null

  return {
    id: result.user.id,
    email: result.user.email,
  }
}

export async function getCurrentSessionUser(): Promise<SessionUserProfile | null> {
  const result = await getCachedSession()
  if (!result?.user) return null

  const { user } = result
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    leaderboardVisible: user.leaderboardVisible,
    leaderboardAlias: user.leaderboardAlias,
    emailVerifiedAt: user.emailVerifiedAt,
    notificationsSeenAt: user.notificationsSeenAt,
    updatedAt: user.updatedAt,
    avatarUrl: user.avatarUrl,
    hasGoogle: Boolean(user.googleSub),
    hasPassword: Boolean(user.passwordHash),
  }
}

export async function requireSessionUser(
  nextPath = '/dashboard',
): Promise<SessionUserProfile> {
  const user = await getCurrentSessionUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`)
  }

  return user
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
